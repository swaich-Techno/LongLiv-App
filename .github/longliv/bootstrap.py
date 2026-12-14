"""Single-use, empty dedicated prototype only. No secret output."""
import hashlib, secrets, subprocess, uuid, re
from pathlib import Path
from inspect_staging import api, sql, inspect, request, error, json, REF, NoRedirect

origin='https://longliv-connected-v1.vercel.app'
here=Path(__file__).parent
gateway_digest='0093f5c5a8a608d509b3e4a44d03da03848ffdf273075f8b1658d3b9862eb48f'
files=sorted(Path('connected/db').glob('0*.sql'))
hashes={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
assert len(files)==8
info=inspect()
assert not any(info[k] for k in ('public_tables','users','ll_exists','files','auth_triggers','ll_functions')) and info['realtime'] and not info.get('migrations')
config=api('/config/auth')
assert config['site_url'].startswith(('http://localhost',origin)) and not config.get('hook_password_verification_attempt_enabled')
print("STAGE write connection",sql("select pg_is_in_recovery() as replica,current_setting('transaction_read_only') as read_only,current_setting('default_transaction_read_only') as default_read_only",False),flush=True)
flags=api("/readonly")
print("STAGE project read only",flags['enabled'],"temporary override",flags['override_enabled'],flush=True)
print("STAGE database status",sql("""select current_user='postgres' is_postgres,pg_database_size(current_database())/1024/1024 mb, (select source from pg_settings where name='default_transaction_read_only') source,(select count(*) from pg_db_role_setting s,unnest(s.setconfig) opt where opt like 'default_transaction_read_only=%') presets""",False),flush=True)
if flags['enabled'] or flags['override_enabled']:
    raise SystemExit("STAGE permanent writes unavailable")
parts=["""
set local lock_timeout='5s';
do $$begin
 if to_regnamespace('ll') is not null or exists(select from auth.users)
 or exists(select from pg_tables where schemaname='public')
 or exists(select from pg_trigger where tgrelid='auth.users'::regclass and not tgisinternal)
 then raise exception 'Project in use'; end if;
end$$;
create extension if not exists pg_cron;
"""]
for p in files:
    body,n=re.subn(r'(?im)^(?:begin|commit);\s*$', '',p.read_text())
    assert n==2 and re.fullmatch('[0-9a-z_]+[.]sql',p.name)
    parts.append(body)
for name,digest in hashes.items():
    parts.append(f"insert into ll.migrations(filename,sha256) values('{name}','{digest}');")
parts.append(f"insert into ll.gateway_keys(digest) values('{gateway_digest}');")
api('/database/migrations',{'name':'longliv_staging_v1','query':'\n'.join(parts)})
print("STAGE migrations committed",flush=True)
