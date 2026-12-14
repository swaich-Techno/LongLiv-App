"""Generate a single rollback-only regression suite for a disposable PostgreSQL copy.

Requires the isolated migration in the SAME outer transaction, at least five
confirmed synthetic Auth users, and no existing ll11 profile or Auth session
for these users. Never run on hosted staging. Caller must ROLLBACK even on error.
"""
import re
from pathlib import Path

tests = Path(__file__).parent
print((tests / 'practical.sql').read_text())
print("""
do $$
declare outsider uuid; sid uuid:=gen_random_uuid(); k int;
begin
 select id into strict outsider from auth.users where id not in (select id from profiles) order by id limit 1;
 insert into profiles(id) values(outsider);
 insert into user_roles(id,role) values(outsider,'client');
 insert into auth.sessions(id,user_id,created_at) values(sid,outsider,now());
 perform set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'session_id',sid)::text,true);
 if who() is not null then raise exception 'Ungated read'; end if;
 insert into gateway_sessions values(sid,outsider,now()+interval '1 hour');
 if who() is distinct from 'client' then raise exception 'Missing gateway session';end if;
 for k in 1..5 loop
  if public.ll11_limit(array['fixture-ip','fixture-account'])<>0 then raise exception 'early limit';end if;
 end loop;
 if public.ll11_limit(array['fixture-ip','other-account'])<>900 or public.ll11_limit(array['other-ip','fixture-account'])<>900
 then raise exception 'Missing IP or account limit';end if;
 update login_rate_limits set started=now()-interval '16 minutes' where key like 'fixture-%';
 if public.ll11_limit(array['fixture-ip','fixture-account'])<>0 then raise exception 'stale lock';end if;
end$$;
""")
for case in ('guards', 'scope_and_lockout', 'refunds', 'joint'):
    body = (tests / (case + '.sql')).read_text()
    body = re.sub(r'(?im)^(begin|rollback);\s*$', '', body)
    body = re.sub(r'\bll(?=\b|_)', 'll11', body)
    # now() is fixed for the entire fixture. Append-only events share timestamps.
    body = body.replace('array_agg(status order by created)', 'array_agg(status order by created,ctid)')
    print('savepoint fixture;')
    print(body)
    print('rollback to fixture; release savepoint fixture;')
