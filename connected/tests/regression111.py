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
