"""Install the separately reviewed v1.2 scope and report counts only."""
import hashlib
import json
from pathlib import Path
import subprocess
import os
from bundle import render
from inspect_staging import inspect, sql, api

def require(ok, message):
    if not ok:
        raise SystemExit(message)

inspect()
probe=sql("""select to_regnamespace('ll120') is not null as pilot,
   (select count(*) from ll111.profiles) existing_members,
   (select count(*) from ll111.user_roles where partner is not null) existing_seats,
   (select count(*) from ll111.bookings) existing_bookings""" )[0]
print('STAGING previous counts',probe,flush=True)
require(probe['existing_members']>=8 and probe['existing_seats']==2,'Unexpected v1.1.1 roster')
digest=Path('.github/v12/gateway.sha256').read_text().strip()
body=render(digest)+'''
set local search_path=ll120,pg_catalog;
insert into profiles(id,name,code,active)
select p.id,p.name,p.code,p.active from ll111.profiles p join auth.users u using(id)
where u.raw_app_meta_data->>'prototype_v11' in ('client1','client2','care','physio','driver','taxi','admin','super')
 and u.email_confirmed_at is not null and u.email like 'll11-%@longliv.test';
insert into user_roles select r.* from ll111.user_roles r join profiles p using(id);
insert into providers(id,service,fee,experience,radius,daily)
 select p.id,s.id,p.fee,p.experience,p.radius,p.daily from ll111.providers p join profiles using(id)
 join ll111.services src on src.id=p.service join services s on s.title=src.title;
do $$begin
if (select count(*) from profiles where active)<>8 or (select count(*) from user_roles where partner is not null)<>2
or (select count(distinct service) from providers where not verified)<>4 then raise exception 'Unexpected roster';end if;
end$$;'''
revision=hashlib.sha256(body.encode()).hexdigest()
if not probe['pilot']:
    require(sql("select count(*) n from pg_proc where pronamespace='public'::regnamespace and left(proname,6)='ll120_'")[0]['n']==0,'Unexpected v1.2 RPCs')
    api('/database/migrations',{'name':'longliv_acceptance_v120','query':"set local lock_timeout='5s';\n"+body+f"\ninsert into ll120.migrations(filename,sha256) values('pilot120','{revision}');"})
require(sql("select sha256 from ll120.migrations where filename='pilot120'")==[{'sha256':revision}],'Migration revision mismatch')
row=sql("""select count(*) tables,count(*) filter(where rowsecurity) protected,
  (select count(*) from ll120.profiles) members,
  (select count(*) from ll120.bookings) bookings,
  (select count(*) from ll120.financial_journals) journals,
  (select count(*) from ll120.partner_upi_proposals) upi_proposals,
  (select require_mfa from ll120.settings) mfa,
  (select trim(prosrc) <> 'select false' from pg_proc where oid = 'll120.pilot_permitted()'::regprocedure) real_payment
 from pg_tables where schemaname in ('ll120','longliv_v12') or (schemaname='public' and tablename='ll120_notifications')""")[0]
print('STAGING current counts',row,flush=True)
require(row['tables']==row['protected'] and row['mfa'] and not row['real_payment'],'Guard validation failed')
site='https://longliv-assist-v12.vercel.app/'
existing=api('/config/auth').get('uri_allow_list') or ''
if isinstance(existing,str) and site not in existing.split(','):
    api('/config/auth',{'uri_allow_list':','.join(filter(None,[existing,site]))},'PATCH')
keys=api('/api-keys?reveal=true')
public_key=next(k['api_key'] for k in keys if k['name']=='anon' and k['type']=='legacy')
sealed=subprocess.run(['openssl','pkeyutl','-encrypt','-pubin','-inkey','.github/v12/install-recipient.pem',
 '-pkeyopt','rsa_padding_mode:oaep','-pkeyopt','rsa_oaep_md:sha256'],input=public_key.encode(),capture_output=True,check=True).stdout
Path(os.environ['RUNNER_TEMP'],'publishable.bin').write_bytes(sealed)
print('PASS protected database connection and clean staging counts',flush=True)
