create table ll120.auth_buckets (
 key text primary key check(key ~ '^[0-9a-f]{64}$'),
 started timestamptz not null,
 attempts integer not null check (attempts between 0 and 120)
);
alter table ll120.auth_buckets enable row level security;
revoke all on ll120.auth_buckets from public,anon,authenticated;

create function public.ll120_auth_limit(proof text, operation text, account_key text,
 network_key text, legacy_key text default null, successful boolean default false)
returns integer language plpgsql security definer set search_path=ll120,pg_catalog as $$
declare
 account_cap int;
 network_cap int;
 stamp timestamptz:=now();
 period interval:='15 minutes';
 wait int;
begin
 if proof is null or not exists(select from gateway_keys where digest=encode(sha256(convert_to(proof,'UTF8')),'hex')) then
  raise exception 'Gateway required' using errcode='42501';
 end if;
 if account_key is null or network_key is null or account_key=network_key
    or account_key !~ '^[0-9a-f]{64}$' or network_key !~ '^[0-9a-f]{64}$'
    or (legacy_key is not null and legacy_key !~ '^[0-9a-f]{64}$') then
  raise exception 'Invalid authentication scope';
 end if;
 case operation
  when 'password' then account_cap:=5; network_cap:=60;
  when 'signup' then account_cap:=3; network_cap:=24;
  when 'recovery' then account_cap:=3; network_cap:=24;
  when 'google_start' then account_cap:=30; network_cap:=30;
  when 'google_finish' then account_cap:=30; network_cap:=30;
  when 'factor' then account_cap:=5; network_cap:=40;
  else raise exception 'Invalid authentication operation';
 end case;
 perform pg_advisory_xact_lock(hashtextextended(k,120121))
 from (select unnest(array[account_key,network_key]) as k order by 1) keys;
 if successful then
  update auth_buckets set attempts=case when key=account_key then 0 else greatest(0,attempts-1) end
   where key in (account_key,network_key) and started>stamp-period;
  return 0;
 end if;
 -- Carry active legacy account locks without carrying the shared-IP lock.
 if operation='password' and legacy_key is not null then
  insert into auth_buckets(key,started,attempts)
   select account_key,started,least(attempts,5) from login_rate_limits
   where key=legacy_key and attempts>=5 and started>stamp-period
   on conflict do nothing;
 end if;
 select max(ceil(extract(epoch from started+period-stamp)))::int into wait from auth_buckets
 where started>stamp-period and ((key=account_key and attempts>=account_cap)
                              or (key=network_key and attempts>=network_cap));
 if coalesce(wait,0)>0 then return wait;end if;
 insert into auth_buckets as old(key,started,attempts)
 values(account_key,stamp,1),(network_key,stamp,1)
 on conflict(key) do update set
  attempts=case when old.started<=stamp-period then 1 else old.attempts+1 end,
  started=case when old.started<=stamp-period then stamp else old.started end;
 return 0;
end$$;
revoke all on function public.ll120_auth_limit(text,text,text,text,text,boolean) from public,authenticated;
grant execute on function public.ll120_auth_limit(text,text,text,text,text,boolean) to anon;

create function ll120.expire_auth_buckets() returns void language sql set search_path=ll120,pg_catalog as $$
 delete from auth_buckets where started<now()-interval '1 day';
$$;
revoke all on function ll120.expire_auth_buckets() from public,anon,authenticated;
do $$ begin
 if exists(select from pg_extension where extname='pg_cron') then
  perform cron.schedule('longliv120-auth-buckets','17 * * * *','select ll120.expire_auth_buckets()');
 end if;
end $$;
notify pgrst,'reload schema';
