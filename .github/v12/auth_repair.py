"""Prove the narrow auth changes in rollback fixtures, then install in staging."""
import hashlib
from pathlib import Path
from inspect_staging import api, inspect, sql
from bundle import render

inspect()
def isolate(text):
    return text.replace("ll120", "ll120_ci").replace("longliv_v12", "longliv_v12_ci").replace("longliv120-", "longliv120-ci-")

migration = Path("connected/v12/auth-limits.sql").read_text()
test = Path("connected/tests/auth-limits.sql").read_text()
assert sql("select to_regnamespace('ll120_ci') is null as clean") == [{"clean": True}]
api("/database/query", {"query": "begin;\nset local lock_timeout='5s';\n" + isolate(
    render("a" * 64) + "\n" + migration + "\n" + test
) + "\nrollback;"})
print("PASS five failures, independent accounts on a shared network, isolated recovery and signup, scoped reset on success and existing locks", flush=True)

name = "auth_limits_121"
revision = hashlib.sha256(migration.encode()).hexdigest()
if not sql(f"select sha256 from ll120.migrations where filename='{name}'"):
    api("/database/migrations", {"name":"longliv_v121_auth_limits","query":
       "set local lock_timeout='5s';\n" + migration +
       f"\ninsert into ll120.migrations(filename,sha256) values('{name}','{revision}');"})
assert sql(f"select sha256 from ll120.migrations where filename='{name}'") == [{"sha256":revision}]
callback = "https://longliv-assist-v12.vercel.app/auth/recovery"
existing = set((api("/config/auth").get("uri_allow_list") or "").split(",")) - {""}
if callback not in existing:
    api("/config/auth", {"uri_allow_list":",".join(sorted(existing | {callback}))},"PATCH")
assert callback in (api("/config/auth").get("uri_allow_list") or "").split(",")
print("PASS staging counters and exact recovery callback", flush=True)
