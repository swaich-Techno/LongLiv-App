-- Supplement for a dedicated project only. Enable the Password Verification
-- Attempt hook only where the feature is available without a plan upgrade.
begin;
create function public.ll_password_check(event jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,ll as $$
declare
 subject uuid := (event->>'user_id')::uuid;
 valid boolean := (event->>'valid')::boolean;
 at_time timestamptz := clock_timestamp();
 bucket text := 'auth:password:' || subject::text;
 hits ll.login_rate_limits;
 remaining integer;
begin
 if subject is null or valid is null then
   return jsonb_build_object('decision','reject','message','Missing password check context','should_logout_user',false);
 end if;
 -- One atomic row per verified user identity. Do not count a successful check
 -- or extend a lock when someone retries during the same window.
 insert into ll.login_rate_limits as current_bucket (key,started,attempts)
 values(bucket,at_time,case when valid then 0 else 1 end)
 on conflict(key) do update set
 started = case when current_bucket.attempts=0 or current_bucket.started <= at_time - interval '15 minutes'
   then at_time else current_bucket.started end,
 attempts = case
   when current_bucket.started <= at_time - interval '15 minutes' then case when valid then 0 else 1 end
   when valid then current_bucket.attempts
   else least(5,current_bucket.attempts + 1) end
 returning * into hits;
 if hits.attempts>=5 then
   remaining:=greatest(1,ceil(extract(epoch from hits.started+interval '15 minutes'-at_time))::int);
   return jsonb_build_object('decision','reject','message','Please retry in '||remaining||' seconds','should_logout_user',false);
 end if;
 return jsonb_build_object('decision','continue');
end$$;
revoke all on function public.ll_password_check(jsonb) from public, anon, authenticated, service_role;
do $$begin
 if exists(select from pg_roles where rolname='supabase_auth_admin') then
   grant execute on function public.ll_password_check(jsonb) to supabase_auth_admin;
 end if;
end$$;
commit;
