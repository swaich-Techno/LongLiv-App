"""Read-only diagnosis. Print categories/counts only, never account or log payloads."""
from collections import Counter
from urllib.parse import urlencode
from datetime import datetime, timedelta, timezone
import json
from inspect_staging import api, sql

project = api()
assert 'longliv' in project["name"].lower().replace(" ", "")
settings = api("/config/auth")
origin = "https://longliv-assist-v12.vercel.app"
allowed = set((settings.get("uri_allow_list") or "").split(","))
print("AUTH settings", json.dumps({
    "google": settings.get("external_google_enabled"),
    "google_client_set": bool(settings.get("external_google_client_id")),
    "google_secret_set": bool(settings.get("external_google_secret")),
    "email": settings.get("external_email_enabled"),
    "signup_confirmed_automatically": settings.get("mailer_autoconfirm"),
    "custom_smtp": bool(settings.get("smtp_host")),
    "mail_limit": settings.get("rate_limit_email_sent"),
    "smtp_interval": settings.get("smtp_max_frequency"),
    "web_callback": origin + "/auth/callback" in allowed,
    "android_callbacks": all(origin + "/auth/android/" + app in allowed for app in ("assist", "management")),
    "site_url_is_v12": (settings.get("site_url") or "").rstrip("/") == origin,
}), flush=True)
print("AUTH registration inventory", sql("""select
 count(*) filter (where u.email_confirmed_at is not null) as confirmed,
 count(*) filter (where u.email_confirmed_at is not null and r.id is null) as confirmed_missing_v12_role,
 count(*) filter (where u.email_confirmed_at is null) as awaiting_confirmation,
 count(*) filter (where u.recovery_sent_at is not null) as recovery_requested
 from auth.users u left join ll120.user_roles r using(id) where u.raw_user_meta_data->>'cohort'='pilot120'"""), flush=True)
print("AUTH Google inventory", sql("""select
 (select count(*) from auth.identities where provider='google') as google_identities,
 (select count(*) from ll120.oauth_identity_bindings where state='approved') as approved_bindings,
 (select count(*) from ll120.oauth_identity_bindings where state='pending') as pending_bindings,
 (select count(*) from auth.sessions s join auth.identities i on i.user_id=s.user_id and i.provider='google'
 where s.created_at>now()-interval '1 day') as recent_google_subject_sessions"""), flush=True)
print("AUTH current limiter state", sql("""select count(*) filter (where attempts>=5 and started>now()-interval '15 minutes') as active_locks,
 count(*) filter (where attempts>=5 and started>now()-interval '1 day') as recent_threshold_buckets
 from ll120.login_rate_limits"""), flush=True)

print("AUTH database audit events", sql("""select payload->>'action' as action,count(*) as count
 from auth.audit_log_entries where created_at>now()-interval '1 day'
 and payload->>'action' in ('login','logout','user_signedup','user_recovery_requested','user_confirmation_requested','user_modified','totp_factor_enrolled')
 group by 1 order by 1"""), flush=True)

end = datetime.now(timezone.utc)
start = end - timedelta(days=1)
try:
    params = urlencode({"sql": "select event_message from auth_logs order by timestamp desc limit 500",
                         "iso_timestamp_start": start.isoformat(), "iso_timestamp_end": end.isoformat()})
    raw = api("/analytics/endpoints/logs.all?" + params)
    events = raw.get("result", []) if isinstance(raw, dict) else []
    categories = Counter()
    for row in events:
        message = str(row.get("event_message", "")).lower()
        if "over_email_send_rate_limit" in message or "email rate limit" in message:
            categories["mail_rate_limit"] += 1
        elif "smtp" in message or "error sending" in message:
            categories["mail_transport"] += 1
        if "/recover" in message:
            categories["recovery_events"] += 1
        if "oauth" in message or "pkce" in message or "code verifier" in message:
            categories["oauth_events"] += 1
        if "bad_code_verifier" in message or "flow_state_not_found" in message:
            categories["oauth_state_or_verifier"] += 1
        if "invalid_credentials" in message:
            categories["invalid_credentials"] += 1
        if "email_not_confirmed" in message:
            categories["email_not_confirmed"] += 1
    print("AUTH sanitized last-day log categories", len(events), dict(categories), flush=True)
except SystemExit:
    print("AUTH log read unavailable under current Supabase access", flush=True)
