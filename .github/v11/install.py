"""Only install a new scope. Never restore, reseed or truncate existing business data."""
from bundle import render,hashlib
from inspect11 import inventory,require,api,sql
state=inventory()
body=render()
digest=hashlib.sha256(body.encode()).hexdigest()
require(state['previous']==1,'unrecognized historical order')
if not state['installed']:
    require(sql("select count(*) n from pg_proc where pronamespace='public'::regnamespace and left(proname,5)='ll11_'")[0]['n']==0,'untracked scope')
    api('/database/migrations',{'name':'longliv_practical_scope','query':"set local lock_timeout='5s';\n"+body+f"\ninsert into ll11.migrations(filename,sha256) values('practical', '{digest}');"})
require(sql("select sha256 from ll11.migrations where filename='practical'")==[{'sha256':digest}],'v11 hash')
require(sql("select count(*) n from ll11.archive")[0]['n']==1,'restricted backup')
require(sql("select count(*) n from pg_tables where schemaname='ll11' and not rowsecurity")[0]['n']==0,'v11 RLS')
print('STAGE PASS isolated installation, restricted backup, RLS',flush=True)
url='https://longliv-assist-v11.vercel.app/'
settings=api('/config/auth')
existing=settings.get('uri_allow_list') or ''
if isinstance(existing,str) and url not in existing.split(','):
    api('/config/auth',{'uri_allow_list':','.join(filter(None,[existing,url]))},'PATCH')
inventory()
