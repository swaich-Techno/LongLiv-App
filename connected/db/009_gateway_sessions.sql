-- Additive staging hardening. Keep Auth users, original seats, and data untouched.
-- LongLiv sessions are valid only after a rate-limited gateway login.
create table ll.gateway_sessions(
 session_id uuid primary key,
 account uuid not null references ll.profiles(id),
 expires_at timestamptz not null
);
alter table ll.gateway_sessions enable row level security;
revoke all on ll.gateway_sessions from public,anon,authenticated;
create index gateway_sessions_expiry on ll.gateway_sessions(expires_at);

create function public.ll_authorize_session(proof text)
returns boolean language plpgsql security definer set search_path=pg_catalog,ll as $$
declare
 subject uuid:=auth.uid();
 claims jsonb:=current_setting('request.jwt.claims',true)::jsonb;
 sid uuid:=(claims->>'session_id')::uuid;
 expiry timestamptz:=least(to_timestamp((claims->>'exp')::bigint),now()+interval '1 hour');
begin
 if proof is null or subject is null or sid is null or expiry<=now()
    or not exists(select from ll.gateway_keys where digest=encode(sha256(convert_to(proof,'UTF8')),'hex'))
    or not exists(select from auth.sessions s join auth.users u on u.id=s.user_id
       join ll.profiles p on p.id=u.id
       where s.id=sid and u.id=subject and u.email_confirmed_at is not null
       and p.active and coalesce(u.banned_until,now())<=now()
       and s.created_at>now()-interval '2 minutes')
 then raise exception 'Gateway login required' using errcode='42501'; end if;
 insert into ll.gateway_sessions(session_id,account,expires_at) values(sid,subject,expiry)
 on conflict(session_id) do nothing;
 return true;
end$$;
revoke all on function public.ll_authorize_session(text) from public,anon,service_role;
grant execute on function public.ll_authorize_session(text) to authenticated;

create or replace function ll.who() returns text language sql stable security definer set search_path=pg_catalog,ll as $$
select r.role from ll.profiles p join ll.user_roles r on r.id=p.id join auth.users u on u.id=p.id
join auth.sessions s on s.user_id=u.id
join ll.gateway_sessions g on g.session_id=s.id and g.account=s.user_id
cross join ll.settings cfg
where p.id=auth.uid() and u.id=p.id and p.active and g.expires_at>now()
and (r.partner is null or not cfg.require_mfa or current_setting('request.jwt.claims',true)::json->>'aal'='aal2')
and u.email_confirmed_at is not null and coalesce(u.banned_until,now())<=now()
and s.id=(current_setting('request.jwt.claims',true)::json->>'session_id')::uuid
$$;
-- Retain no expired gateway authorizations beyond the next scheduled sweep.
select cron.schedule('longliv-session-expiry','*/15 * * * *',
  'delete from ll.gateway_sessions where expires_at <= now()');
notify pgrst,'reload schema';
