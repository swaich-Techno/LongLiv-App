"""Verify MFA and financial boundaries in rollback fixtures before live installation."""
from pathlib import Path
import hashlib
from inspect_staging import api, inspect, sql
from bundle import render

inspect()
def isolate(text):
    return text.replace("ll120", "ll120_ci").replace("longliv_v12", "longliv_v12_ci").replace("longliv120-", "longliv120-ci-")

body = Path("connected/v12/management-identities.sql").read_text()
files = ("oauth.sql", "oauth-workspace.sql", "provider-upi-gate.sql")
base = render("a" * 64) + "\n".join(Path("connected/v12", path).read_text() for path in files) + "\n"
test = Path("connected/tests/management-identities.sql").read_text()
assert sql("select to_regnamespace('ll120_ci') is null as clean") == [{"clean": True}]
api("/database/query", {"query": "begin;\nset local lock_timeout='5s';\n" + isolate(base + body + test) + "\nrollback;"})
print("PASS verified ownership, no public promotion, Super Admin approval, MFA, operational access and independent financial seats",flush=True)
name = "management_identities_121"
revision = hashlib.sha256(body.encode()).hexdigest()
if not sql(f"select sha256 from ll120.migrations where filename='{name}'"):
    api("/database/migrations", {"name":"longliv_v121_management_identities","query":
       "set local lock_timeout='5s';\n" + body +
       f"\ninsert into ll120.migrations(filename,sha256) values('{name}','{revision}');"})
assert sql(f"select sha256 from ll120.migrations where filename='{name}'") == [{"sha256":revision}]
print("PASS targeted staging management migration",flush=True)
