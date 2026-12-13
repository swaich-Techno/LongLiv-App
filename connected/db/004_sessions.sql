begin;
create function public.ll_success(account text,pair text,network text) returns void language sql security definer set search_path=ll,pg_catalog as $$
 update login_rate_limits set attempts=greatest(0,attempts-1) where key in(account,pair,network);
$$;
revoke all on function public.ll_success from public,anon,authenticated;
grant execute on function public.ll_success to service_role;
create or replace function ll.who() returns text language sql stable security definer set search_path=ll,pg_catalog as $$
select role from profiles join user_roles using(id) cross join settings
where profiles.id=auth.uid() and active
and (partner is null or not require_mfa or current_setting('request.jwt.claims',true)::json->>'aal'='aal2')
and exists(select 1 from auth.users u join auth.sessions s on s.user_id=u.id where u.id=auth.uid() and u.email_confirmed_at is not null and coalesce(u.banned_until,now())<=now() and s.id=(current_setting('request.jwt.claims',true)::json->>'session_id')::uuid)
$$;
notify pgrst,'reload schema';
commit;
