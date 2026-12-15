"""Compare and apply dispatch eligibility guard, with no fictional payment address."""
import hashlib
from pathlib import Path
from inspect_staging import inspect,api,sql
inspect()
body=Path('connected/v12/provider-upi-gate.sql').read_text()
digest=hashlib.sha256(body.encode()).hexdigest()
if not sql("select sha256 from ll120.migrations where filename='provider_upi_gate_120'"):
    api('/database/migrations',{'name':'longliv_v120_provider_upi_gate',
      'query':"set local lock_timeout='5s';\n"+body+
        f"\ninsert into ll120.migrations(filename,sha256) values('provider_upi_gate_120','{digest}');"})
assert sql("select sha256 from ll120.migrations where filename='provider_upi_gate_120'")==[{'sha256':digest}]
# Exercise the actual deployed guard in a rolled-back session for an existing
# synthetic account. No location, payout or transfer is created.
api('/database/query',{'query':"""begin;
set local search_path=ll120,pg_catalog;
do $$
declare member uuid; sid uuid:=gen_random_uuid(); action text;
begin
 select u.id into strict member from auth.users u join providers p using(id)
  where u.raw_app_meta_data->>'prototype_v11'='care' and u.email like 'll11-%@longliv.test';
 if exists(select from payout_destinations p where p.provider=member and p.checker is not null) then
   raise exception 'Fixture no longer owns an unverified provider account';end if;
 insert into auth.sessions(id,user_id,created_at) values(sid,member,now());
 insert into gateway_sessions(session_id,account,expires_at,second_factor)
  values(sid,member,now()+interval '5 minutes',false);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',member,'session_id',sid)::text,true);
 foreach action in array array['shift','accept','provider_payout'] loop
  begin
   perform public.ll120_action(action,'{}');
   raise exception 'UPI check failed';
  exception when raise_exception then
   if sqlerrm<>'Register a UPI destination and complete independent ownership verification first' then raise;end if;
  end;
 end loop;
 if dispatch_ready(member) then raise exception 'Unverified provider discoverable';end if;
end$$;
rollback;"""})
print('PASS actual hosted mandatory provider UPI gate without fictional payout details',flush=True)
