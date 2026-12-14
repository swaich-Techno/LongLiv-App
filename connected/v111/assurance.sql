set local search_path=ll111,pg_catalog;
-- Old memberships, approvals and credentials remain in their original scopes.
create or replace function ll.register() returns trigger language plpgsql security definer set search_path=ll,pg_catalog as $$
begin
 if new.raw_user_meta_data->>'cohort' in ('practical11','acceptance111') then return new; end if;
 insert into profiles(id) values(new.id);
 insert into user_roles(id,role) values(new.id,case when new.raw_user_meta_data->>'workspace'='provider' then 'provider' else 'client' end);
 return new;
end$$;

alter table tracking_sessions add column login uuid;
alter table gateway_sessions add column second_factor boolean not null default false;
create table factor_steps(account uuid primary key references profiles, last_step bigint not null, verified timestamptz not null default now());
alter table factor_steps enable row level security;
revoke all on factor_steps from public,anon,authenticated;
update settings set require_mfa=true;
alter table settings add constraint enforce_mfa check(require_mfa is true);

-- The gateway verifies the TOTP with a per-person seed bound to a trusted Auth identity.
-- A successful password grant alone never creates a management session.
create function public.ll111_authorize_session(proof text, factor_step bigint, management boolean)
returns boolean language plpgsql security definer set search_path=ll111,pg_catalog as $$
declare
 u uuid:=auth.uid(); r user_roles; sid uuid:=(current_setting('request.jwt.claims',true)::json->>'session_id')::uuid;
begin
 perform password_grant(proof);
 select * into strict r from user_roles where id=u;
 if (r.partner is not null) is distinct from management then raise exception 'Wrong workspace';end if;
 if r.partner is not null then
  if factor_step is null or abs(factor_step-floor(extract(epoch from clock_timestamp())/30))>1
    or (select raw_app_meta_data->>'prototype_v11' from auth.users where id=u) is distinct from r.role
    then raise exception 'Partner verification required';end if;
  insert into factor_steps(account,last_step) values(u,factor_step)
  on conflict(account) do update set last_step=excluded.last_step,verified=now()
  where factor_steps.last_step < excluded.last_step;
  if not found then raise exception 'Use a fresh code';end if;
  update gateway_sessions set second_factor=true,expires_at=least(expires_at,now()+interval '30 minutes')
    where session_id=sid and account=u;
 end if;
 return true;
end$$;
revoke all on function public.ll111_authorize_session from public,anon,service_role;
grant execute on function public.ll111_authorize_session to authenticated;
revoke all on function public.ll111_claim_invitation() from public,anon,authenticated;

create or replace function ll111.who() returns text language sql stable security definer set search_path=pg_catalog,ll111 as $$
select r.role from ll111.profiles p join ll111.user_roles r on r.id=p.id join auth.users u on u.id=p.id
join auth.sessions s on s.user_id=u.id join gateway_sessions g on g.account=p.id and g.session_id=s.id
where p.id=auth.uid() and p.active and g.expires_at>now()
and (r.partner is null or (g.second_factor and u.raw_app_meta_data->>'prototype_v11'=r.role))
and u.email_confirmed_at is not null and coalesce(u.banned_until,now())<=now()
and s.id=(current_setting('request.jwt.claims',true)::json->>'session_id')::uuid
$$;
create function public.ll111_revoke() returns void language plpgsql security definer set search_path=ll111,pg_catalog as $$
begin
 if who() is null then raise exception 'Session unavailable';end if;
 perform close_shift(auth.uid());
 update gateway_sessions set expires_at=now() where account=auth.uid() and expires_at>now();
 insert into audit_logs(actor,op) values(auth.uid(),'revoke');
end$$;
revoke all on function public.ll111_revoke from public,anon;
grant execute on function public.ll111_revoke to authenticated;

-- Stop orphaned sharing even after a process kill, session expiry or permission reset.
create function ll111.expire_tracking() returns void language plpgsql security definer set search_path=ll111,pg_catalog as $$
declare u uuid;
begin
 for u in select h.provider from provider_shifts h join tracking_sessions t on t.shift=h.id
  where h.ended is null and t.stopped is null and not exists(
   select from gateway_sessions g join auth.sessions s on s.id=g.session_id and s.user_id=g.account
   where g.session_id=t.login and g.account=h.provider and g.expires_at>now())
 loop perform close_shift(u);end loop;
end$$;
revoke all on function ll111.expire_tracking from public,anon,authenticated;
do $$begin if exists(select from pg_extension where extname='pg_cron') then
 perform cron.schedule('longliv111-tracking-expiry','*/5 * * * *','select ll111.expire_tracking()');
end if;end$$;

-- Only opaque, recipient-encrypted CMS envelopes. No client-readable grants.
create table ci_envelopes(run_id bigint primary key, sealed text not null, expires timestamptz default now()+interval '15 minutes');
alter table ci_envelopes enable row level security;
revoke all on ci_envelopes from public,anon,authenticated;
create function public.ll111_stage_envelope(proof text,job bigint,payload text) returns boolean
language plpgsql security definer set search_path=ll111,pg_catalog as $$
begin
 if encode(sha256(convert_to(proof,'UTF8')),'hex') is distinct from 'RELAY_DIGEST'
  or payload !~ '^[A-Za-z0-9+/=]+$' or length(payload)>30000 then raise exception 'Denied';end if;
 insert into ci_envelopes(run_id,sealed) values(job,payload);
 return true;
end$$;
revoke all on function public.ll111_stage_envelope from public,authenticated;
grant execute on function public.ll111_stage_envelope to anon;
notify pgrst,'reload schema';
