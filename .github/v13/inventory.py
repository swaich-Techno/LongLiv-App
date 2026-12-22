"""Read-only pilot inventory. Output contains counts and capability flags only."""
from inspect_staging import api, sql, REF

project = api()
assert project["id"] == REF and "longliv" in project["name"].lower().replace(" ", "")
auth = api("/config/auth")
print("Pilot mail and MFA", {
    "brevo": "brevo" in (auth.get("smtp_host") or "").lower(),
    "custom_smtp": bool(auth.get("smtp_host")),
    "six_digits": auth.get("mailer_otp_length") == 6,
    "token_template": ".Token" in (auth.get("mailer_templates_magic_link_content") or ""),
    "autoconfirm": auth.get("mailer_autoconfirm"),
    "totp": auth.get("mfa_totp_enroll_enabled"),
    "google": auth.get("external_google_enabled"),
})
print("DB inventory", sql("""
 select (select count(*) from ll120.migrations) migrations,
 (select count(*) from pg_tables where schemaname='ll120' and not rowsecurity) without_rls,
 (select count(*) from ll120.services) services,
 (select count(*) from ll120.management_members) invitations,
 (select count(*) from ll120.management_members where subject is not null) linked,
 (select count(*) from ll120.partner_upi_proposals) upi_proposals,
 (select count(*) from ll120.rotation_versions where pilot) live_versions,
 (select count(*) from ll120.bookings) bookings,
 (select count(*) from ll120.financial_journals) journals,
 (select count(*) from longliv_v12.service_localities where version=2) localities,
 (select count(*) from auth.identities where provider='google') google_identities,
 (select count(*) from ll120.profiles) profiles
"""))
