"""Restricted inventory for the dedicated LongLiv project. No secrets in logs."""
import os
import json
import sys
from urllib import request, error

REF = "pwlusueiytnuvzmkfimt"
BASE = f"https://api.supabase.com/v1/projects/{REF}"
class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        return None

def api(path="", body=None, method=None):
    token = os.environ["SUPABASE_ACCESS_TOKEN"].strip()
    if not token:
        raise SystemExit("Missing Supabase Actions secret")
    headers = {"Authorization":"Bearer "+token, "Content-Type":"application/json"}
    req = request.Request(BASE+path, headers=headers,
        data=None if body is None else json.dumps(body).encode(), method=method)
    try:
        with request.build_opener(NoRedirect).open(req, timeout=45) as res:
            return json.loads(res.read() or b"null")
    except error.HTTPError as ex:
        import re
        reason=ex.read().decode(errors="replace")
        codes=re.findall(r'ERROR:\s+([A-Z0-9]{5})\b',reason)
        print("Management request",path.split('?')[0],"HTTP",ex.code,"SQLSTATE",codes[:1],flush=True)
        if path.startswith('/database/'):
            print("STAGE sql category",re.findall(r'cannot execute [A-Z ]+ in a read-only transaction|permission denied for [a-z ]+|extension "[a-z_]+" is not available|must be owner of [a-z_ ]+|relation "[a-z_.]+" does not exist|syntax error at or near "[a-z_]+"',reason.replace(chr(92),''))[:1])
        if ex.code==403:
            print("STAGE access categories",re.findall(r"database[_:a-z]+|auth[_:a-z]+|insufficient [a-z ]+|permission[s]?|privileges",reason.lower())[:8])
        raise SystemExit(1) from None

def sql(text, read_only=True):
    return api("/database/query", {"query": text, **({"read_only":True} if read_only else {})})

def inspect():
    p=api()
    name=p.get("name","").lower().replace(" ","")
    if p.get("id")!=REF or "longliv" not in name:
        raise SystemExit("Unexpected project")
    print("STAGE project matches", p["status"], "stage label",any(s in name for s in ("stage","staging","dev","test","proto","demo")),flush=True)
    if not any(s in name for s in ("stage","staging","dev","test","proto","demo")):
        raise SystemExit("STAGE label missing")
    if p["status"]!="ACTIVE_HEALTHY":
        raise SystemExit("Project is not active and healthy")
    inventory=sql("""select (select count(*) from auth.users) users,
      (select count(*) from pg_tables where schemaname='public') public_tables,
      (select count(*) from pg_tables where schemaname='ll') private_tables,
      to_regnamespace('ll') is not null as ll_exists,
      to_regclass('supabase_migrations.schema_migrations') is not null as has_history,
      exists(select from pg_publication where pubname='supabase_realtime') as realtime,
      exists(select from pg_extension where extname='pg_cron') as cron,
      (select count(*) from pg_trigger where tgrelid='auth.users'::regclass and not tgisinternal) auth_triggers,
      (select count(*) from storage.objects) files,
      (select count(*) from pg_proc where pronamespace='public'::regnamespace and left(proname,3)='ll_') as ll_functions""")[0]
    if inventory["has_history"]:
        inventory["migrations"]=sql("select count(*) n from supabase_migrations.schema_migrations")[0]["n"]
    print("STAGE inventory",json.dumps(inventory),flush=True)
    if inventory["public_tables"]:
        print("STAGE public inventory",json.dumps(sql("""select count(*) tables_with_rows,sum(n_live_tup) approx_rows from pg_stat_user_tables where schemaname='public' and n_live_tup>0""")),flush=True)
    config=api("/config/auth")
    print("STAGE auth",json.dumps({k:config.get(k) for k in ("disable_signup","external_email_enabled","mailer_autoconfirm","hook_password_verification_attempt_enabled","mfa_totp_enroll_enabled")}),"default_redirect",config.get("site_url","").startswith(("http://localhost","https://longliv-connected-v1.vercel.app")),flush=True)
    print("STAGE key types", [k.get('type') for k in api('/api-keys?reveal=false')],flush=True)
    return inventory
if __name__=="__main__":
    inspect()
