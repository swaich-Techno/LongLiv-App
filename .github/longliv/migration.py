from pathlib import Path
import re,hashlib
gateway_digest='0093f5c5a8a608d509b3e4a44d03da03848ffdf273075f8b1658d3b9862eb48f'
files=sorted(Path('connected/db').glob('00[1-8]_*.sql'))
hashes={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
assert len(files)==8
parts=["""
set local lock_timeout='5s';
do $$begin
 if to_regnamespace('ll') is not null or exists(select from auth.users)
 or exists(select from pg_tables where schemaname='public')
 or exists(select from storage.objects)
 or exists(select from pg_proc where pronamespace='public'::regnamespace and left(proname,3)='ll_')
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
query='\n'.join(parts)
if __name__=='__main__':
    print('begin;')
    print(query)
    print('commit;')
