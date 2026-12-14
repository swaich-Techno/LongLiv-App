from bundle111 import render,hashlib,root
from inspect11 import inventory,sql,api,require
import sys
url='https://longliv-assist-v111.vercel.app/'
require(inventory()['installed'],'v11 required')
state=sql("""select to_regnamespace('ll111') is not null installed,
 (select count(*) from ll11.user_roles where partner is not null) seats,
 (select count(*) from ll11.profiles p join auth.users u using(id) where u.raw_app_meta_data ? 'prototype_v11') members,
 (select count(*) from ll11.bookings) bookings,
 (select count(*) from ll11.financial_journals) journals,
 (select count(*) from ll11.rotation_versions) versions,
 (select count(*) from ll11.provider_shifts where ended is null) shifts,
 position('practical11' in pg_get_functiondef('ll.register()'::regprocedure))>0 as routed""")[0]
print("ACCEPT previous",state,flush=True)
require(state['members']==8 and state['seats']==2 and state['routed'],'Unexpected installation')
body=render()+'\n'+(root/'roster.sql').read_text()
digest=hashlib.sha256(body.encode()).hexdigest()
if not state['installed'] and 'install' in sys.argv:
    require(not any(state[k] for k in ('bookings','journals','versions','shifts')),'Review changed staging before isolating')
    require(sql("select count(*) n from pg_proc where pronamespace='public'::regnamespace and left(proname,6)='ll111_'")[0]['n']==0,'untracked RPC')
    api('/database/migrations',{'name':'longliv_acceptance_111','query':"set local lock_timeout='5s';\n"+body+f"\ninsert into ll111.migrations(filename,sha256) values('acceptance111','{digest}');"})
if state['installed'] or 'install' in sys.argv:
    require(sql("select sha256 from ll111.migrations where filename='acceptance111'")==[{'sha256':digest}],'digest')
    row=sql("""select count(*) tables,count(*) filter(where rowsecurity) protected,
        (select count(*) from ll111.profiles) members,
        (select count(*) from ll111.providers) providers,
        (select count(*) from ll111.bookings) bookings,
        (select count(*) from ll111.payments) payments,
        (select count(*) from ll111.financial_journals) journals,
        (select count(*) from ll111.rotation_versions) versions,
        (select count(*) from ll111.provider_locations) points,
        (select count(*) from ll111.factor_steps) activated,
        (select require_mfa from ll111.settings) mfa
       from pg_tables where schemaname='ll111' or (schemaname='public' and tablename='ll111_notifications')""")[0]
    print('ACCEPT current',row,flush=True)
    require(row['protected']==row['tables'] and row['mfa'],'security check')
    if 'install' in sys.argv:
        existing=api('/config/auth').get('uri_allow_list') or ''
        if isinstance(existing,str) and url not in existing.split(','):
            api('/config/auth',{'uri_allow_list':','.join(filter(None,[existing,url]))},'PATCH')
