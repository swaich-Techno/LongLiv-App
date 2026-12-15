"""Verify OAuth configuration and apply the tested role-routing change to staging."""
import hashlib
import re
from pathlib import Path
from bundle import render
from inspect_staging import api, inspect, sql

inspect()
origin = "https://longliv-assist-v12.vercel.app"
paths = ("/auth/callback", "/auth/android/assist", "/auth/android/management")
config = api("/config/auth")
allowed = {value.strip() for value in (config.get("uri_allow_list") or "").split(",")}
assert config.get("external_google_enabled") and config.get("external_email_enabled")
assert {origin + path for path in paths} <= allowed
assert re.fullmatch(r"[\w-]+\.apps\.googleusercontent\.com", config.get("external_google_client_id", "").split(",")[0])
assert config.get("external_google_secret"), "No Google OAuth secret configured"
print("PASS Google and email providers, Google client identifier and exact callback allowlist", flush=True)

def isolate(query):
    return query.replace("ll120", "ll120_ci").replace("longliv_v12", "longliv_v12_ci").replace("longliv120-", "longliv120-ci-")

migration = Path("connected/v12/oauth-workspace.sql").read_text()
digest = hashlib.sha256(migration.encode()).hexdigest()
fixture = Path("connected/tests/oauth-routing12.sql").read_text()
suite = Path("connected/tests/oauth12.sql").read_text()
assert sql("select to_regnamespace('ll120_ci') is null as clean") == [{"clean": True}]
api("/database/query", {"query": "begin;\nset local lock_timeout='5s';\n" + isolate(
    render("a" * 64) + "\n" + Path("connected/v12/oauth.sql").read_text() + "\n" +
    migration + "\n" + fixture + "\n" + re.sub(r"(?m)^(begin|rollback);\s*$", "", suite)
) + "\nrollback;"})
print("PASS client and provider routing, Admin invitation, canonical roles and mandatory MFA in rollback fixtures", flush=True)

if not sql("select sha256 from ll120.migrations where filename='oauth_workspace_121'"):
    api("/database/migrations", {"name": "longliv_v121_oauth_workspace", "query":
        "set local lock_timeout='5s';\n" + migration +
        f"\ninsert into ll120.migrations(filename,sha256) values('oauth_workspace_121','{digest}');"})
assert sql("select sha256 from ll120.migrations where filename='oauth_workspace_121'") == [{"sha256": digest}]
print("PASS narrow staging role-routing migration", flush=True)
