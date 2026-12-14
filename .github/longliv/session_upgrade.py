"""One additive change with checksum checks, no bootstrap, account or role writes."""
from pathlib import Path
import hashlib
from inspect_staging import api, sql
from recover import verify, require

path=Path('connected/db/009_gateway_sessions.sql')
digest=hashlib.sha256(path.read_bytes()).hexdigest()
recorded=verify()
history=sql("select count(*) n from supabase_migrations.schema_migrations where name='longliv_gateway_sessions'")[0]['n']
if path.name in recorded:
    require(recorded[path.name]==digest and history==1,'unexpected session migration')
    print('STAGE session migration already recorded. No changes.')
else:
    require(history==0 and len(recorded)==8,'unrecognized migration state')
    require(sql("select to_regclass('ll.gateway_sessions') is null and to_regprocedure('public.ll_authorize_session(text)') is null as clean")[0]['clean'],'untracked gateway objects')
    query="set local lock_timeout='5s';\n"+path.read_text()+f"\ninsert into ll.migrations(filename,sha256) values('{path.name}','{digest}');"
    api('/database/migrations',{'name':'longliv_gateway_sessions','query':query})
    print('STAGE applied independent session migration',flush=True)
    require(verify().get(path.name)==digest,'new checksum')
check=sql("""select
  has_function_privilege('authenticated','public.ll_authorize_session(text)','execute')
  and not has_function_privilege('anon','public.ll_authorize_session(text)','execute')
  and not has_table_privilege('authenticated','ll.gateway_sessions','select')
  and exists(select from cron.job where jobname='longliv-session-expiry' and active)
  and (select count(*) from supabase_migrations.schema_migrations where name='longliv_gateway_sessions')=1 as ok""")
require(check[0]['ok'],'session gates')
print('STAGE PASS session gate grants, expiry and history')
