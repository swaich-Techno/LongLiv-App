"""Disposable PostgreSQL only. Host runs read-only inspection independently."""
from pathlib import Path
import subprocess,sys
sql=subprocess.check_output([sys.executable,'connected/tests/regression11.py'],text=True)
sql=sql.replace('ll11','ll111').replace("insert into gateway_sessions values(sid,ids[i],now()+interval '1 hour');","""insert into gateway_sessions values(sid,ids[i],now()+interval '1 hour',false);
 if i>2 then
  update auth.users set raw_app_meta_data=jsonb_build_object('prototype_v11',case when i=3 then 'admin' else 'super' end) where id=ids[i];
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[i],'session_id',sid)::text,true);
  if who() is not null then raise exception 'password only partner';end if;
  update gateway_sessions set second_factor=true where account=ids[i];
 end if;""")
print(sql)
print("""
do $$begin
 perform set_config('request.jwt.claims',current_setting('v11.claim3'),true);
 if who() is distinct from 'admin' then raise exception 'management unavailable';end if;
 perform public.ll111_revoke();
 if who() is not null then raise exception 'revocation failed';end if;
 if exists(select from pg_tables where schemaname='ll111' and not rowsecurity) then raise exception 'RLS';end if;
end$$;""")
print("""
do $$
declare
 actor uuid; agreed uuid; session2 uuid:=gen_random_uuid(); location_denied boolean:=false;
begin
 perform set_config('request.jwt.claims',current_setting('v11.claim2'),true);
 actor:=auth.uid();
 perform public.ll111_action('shift','{"value":"consent"}');
 select t.shift into strict agreed from tracking_sessions t join provider_shifts h on t.shift=h.id
 where h.provider=actor and h.ended is null and t.login=(current_setting('v11.claim2')::json->>'session_id')::uuid;
 insert into auth.sessions(id,user_id,created_at) values(session2,actor,now());
 insert into gateway_sessions values(session2,actor,now()+interval '1 hour',false);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'session_id',session2)::text,true);
 begin
   perform public.ll111_action('location',jsonb_build_object('id',agreed));
 exception when no_data_found then location_denied:=true;end;
 if not location_denied then raise exception 'cross-device location';end if;
 update gateway_sessions set expires_at=now()-interval '1 minute'
  where account=actor and session_id<>session2;
 perform expire_tracking();
 if exists(select from provider_shifts where id=agreed and ended is null) or
    exists(select from tracking_consents where shift=agreed and revoked is null)
 then raise exception 'orphaned location';end if;
 if exists(select from provider_locations) then raise exception 'unexpected position';end if;
end$$;
""")
