-- Add OAuth identity aliases to the v1.2 scope. Earlier releases are unaffected.
set local search_path=ll120,pg_catalog;
alter table gateway_sessions add column if not exists subject uuid references auth.users(id);
create table oauth_identity_bindings (
 subject uuid primary key references auth.users(id),
 google_subject text not null unique,
 actor uuid references profiles(id),
 state text not null check(state in ('pending','approved','suspended','revoked')),
 email text not null,
 created timestamptz not null default now(),
 changed timestamptz not null default now()
);
create unique index one_approved_google_per_actor on oauth_identity_bindings(actor)
 where state in ('approved','suspended');
create table oauth_owner (
 singleton boolean primary key default true check(singleton),
 expected_email text not null check(length(expected_email) between 4 and 254)
);
alter table oauth_identity_bindings enable row level security;
alter table oauth_owner enable row level security;
revoke all on oauth_identity_bindings,oauth_owner from public,anon,authenticated;

create function ll120.google_verified(who_id uuid)
returns table(provider_subject text, verified_email text)
language sql stable set search_path=pg_catalog as $$
 select coalesce(nullif(i.identity_data->>'sub',''),i.provider_id),lower(i.identity_data->>'email')
 from auth.identities i join auth.users u on u.id=i.user_id
 where i.user_id=who_id and i.provider='google'
  and i.identity_data->>'email_verified'='true'
  and lower(i.identity_data->>'email')=lower(u.email)
  and u.email_confirmed_at is not null and coalesce(u.banned_until,now())<=now()
$$;

create function ll120.principal()
returns uuid language sql stable security definer set search_path=ll120,pg_catalog as $$
 select p.id from gateway_sessions g
 join profiles p on p.id=g.account
 join user_roles r on r.id=p.id
 join auth.sessions s on s.id=g.session_id
 join auth.users u on u.id=s.user_id
 where g.session_id=(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'session_id')::uuid
   and s.user_id=auth.uid() and coalesce(g.subject,g.account)=s.user_id
   and g.expires_at>now() and p.active and u.email_confirmed_at is not null and coalesce(u.banned_until,now())<=now()
   and (r.partner is null or g.second_factor)
   and (g.subject is null or exists(select from oauth_identity_bindings b
      join lateral google_verified(b.subject) i on i.provider_subject=b.google_subject
      where b.subject=s.user_id and b.actor=g.account and b.email=i.verified_email and b.state='approved'))
$$;
revoke all on function ll120.principal() from public,anon,authenticated;
grant execute on function ll120.principal() to authenticated;
create or replace function ll120.who()
returns text language sql stable security definer set search_path=ll120,pg_catalog as $$
 select r.role from user_roles r where r.id=principal()
$$;

-- Replace only the authenticated business identity lookup in known v1.2
-- functions. Gateway authorizers must still use the verified Supabase subject.
do $$
declare fn regprocedure; body text; exists_expected boolean;
begin
 foreach fn in array array[
  'll120.base_action(text,jsonb)'::regprocedure,'ll120.base_read()'::regprocedure,
  'll120.legacy_action(text,jsonb)'::regprocedure,'ll120.legacy_read()'::regprocedure,
  'public.ll120_action(text,jsonb)'::regprocedure,'public.ll120_read()'::regprocedure,
  'll120.myseat()'::regprocedure] loop
  body:=pg_get_functiondef(fn);
  if position('auth.uid()' in body)=0 then raise exception 'Unexpected identity definition in %',fn;end if;
  body:=replace(body,'auth.uid()','ll120.principal()');
  body:=replace(body,'where s.user_id=actor and s.id=', 'where s.user_id=coalesce(g.subject,g.account) and g.account=actor and s.id=');
  execute body;
 end loop;
end$$;
create or replace function public.ll120_revoke() returns void language plpgsql security definer set search_path=ll120,pg_catalog as $$
declare actor_id uuid:=principal();
begin
 if actor_id is null then raise exception 'Session unavailable';end if;
 perform close_shift(actor_id);
 update gateway_sessions set expires_at=now() where account=actor_id and expires_at>now();
 insert into audit_logs(actor,op) values(actor_id,'revoke');
end$$;
drop policy own_alerts on public.ll120_notifications;
create policy own_alerts on public.ll120_notifications for select to authenticated
 using(recipient=ll120.principal());

-- Phase one reveals a role only to the trusted backend. A Google identity
-- cannot use a raw OAuth token to read any private LongLiv data.
create function public.ll120_oauth_role(proof text, management boolean)
returns text language plpgsql security definer set search_path=ll120,pg_catalog as $$
declare u uuid:=auth.uid(); i record; binding oauth_identity_bindings; target_role text;
begin
 if proof is null or not exists(select from gateway_keys where digest=encode(sha256(convert_to(proof,'UTF8')),'hex')) then raise exception 'Gateway required';end if;
 select * into strict i from google_verified(u);
 select * into binding from oauth_identity_bindings where subject=u;
 if binding.state in ('suspended','revoked') then return 'denied';end if;
 if binding.state='approved' then
  select r.role into target_role from user_roles r join profiles p using(id) where r.id=binding.actor and p.active;
  return coalesce(target_role,'denied');
 end if;
 if exists(select from oauth_owner where expected_email=i.verified_email) then return 'super';end if;
 if management then
  insert into oauth_identity_bindings(subject,google_subject,state,email)
   values(u,i.provider_subject,'pending',i.verified_email) on conflict(subject) do nothing;
  return 'pending';
 end if;
 select role into target_role from user_roles where id=u;
 return coalesce(target_role,'client');
end$$;

create function public.ll120_oauth_grant(proof text, management boolean, factor_step bigint)
returns boolean language plpgsql security definer set search_path=ll120,pg_catalog as $$
declare
 u uuid:=auth.uid(); i record; role_now text; mapped uuid;
 sid uuid:=(current_setting('request.jwt.claims',true)::jsonb->>'session_id')::uuid;
 expires timestamptz:=to_timestamp((current_setting('request.jwt.claims',true)::jsonb->>'exp')::bigint);
begin
 if sid is null or expires<=now() or not exists(select from auth.sessions s where s.id=sid and s.user_id=u and s.created_at>now()-interval '10 minutes') then
  raise exception 'Fresh Google session required';end if;
 perform pg_advisory_xact_lock(120903);
 role_now:=public.ll120_oauth_role(proof,management);
 if role_now in ('pending','denied') or (role_now in ('admin','super')) is distinct from management then raise exception 'Workspace access denied';end if;
 select * into strict i from google_verified(u);
 select actor into mapped from oauth_identity_bindings where subject=u and state='approved';
 if management then
  if factor_step is null or abs(factor_step-floor(extract(epoch from clock_timestamp())/30))>1 then raise exception 'Authenticator required';end if;
  if mapped is null then
   if role_now<>'super' or not exists(select from oauth_owner where expected_email=i.verified_email)
     or exists(select from oauth_identity_bindings where subject=u and state in ('suspended','revoked')) then raise exception 'Approval required';end if;
   select id into strict mapped from user_roles where role='super';
   insert into oauth_identity_bindings(subject,google_subject,actor,state,email) values(u,i.provider_subject,mapped,'approved',i.verified_email)
    on conflict(subject) do update set actor=excluded.actor,state='approved',changed=now()
    where oauth_identity_bindings.state='pending';
   insert into audit_logs(actor,op,target) values(mapped,'google_owner_activated',u);
  end if;
  if not exists(select from profiles where id=mapped and active) then raise exception 'Account suspended';end if;
  insert into factor_steps(account,last_step) values(mapped,factor_step)
   on conflict(account) do update set last_step=excluded.last_step,verified=now() where factor_steps.last_step<excluded.last_step;
  if not found then raise exception 'Use a fresh code';end if;
 else
  if mapped is null then
   if exists(select from oauth_identity_bindings where subject=u) then raise exception 'Identity already reserved';end if;
   insert into profiles(id) values(u) on conflict do nothing;
   insert into user_roles(id,role) values(u,'client') on conflict do nothing;
   mapped:=u;
   if not exists(select from user_roles r join profiles p using(id) where r.id=u and p.active and r.partner is null) then raise exception 'Public workspace required';end if;
   insert into oauth_identity_bindings(subject,google_subject,actor,state,email) values(u,i.provider_subject,mapped,'approved',i.verified_email);
  end if;
 end if;
 if not exists(select from oauth_identity_bindings b where b.subject=u and b.actor=mapped and b.state='approved' and b.google_subject=i.provider_subject and b.email=i.verified_email)
  then raise exception 'Identity mismatch';end if;
 insert into gateway_sessions(session_id,account,expires_at,second_factor,subject)
 values(sid,mapped,least(expires,now()+case when management then interval '30 minutes' else interval '1 hour' end),management,u)
 on conflict(session_id) do nothing;
 if not found then raise exception 'Use a new Google session';end if;
 return true;
end$$;

create function public.ll120_set_oauth_owner(proof text, owner_email text)
returns boolean language plpgsql security definer set search_path=ll120,pg_catalog as $$
begin
 if proof is null or not exists(select from gateway_keys where digest=encode(sha256(convert_to(proof,'UTF8')),'hex')) then raise exception 'Gateway required';end if;
 insert into oauth_owner(expected_email) values(lower(trim(owner_email))) on conflict(singleton) do nothing;
 return exists(select from oauth_owner where expected_email=lower(trim(owner_email)));
end$$;

create function public.ll120_admin_identities()
returns jsonb language plpgsql stable security definer set search_path=ll120,pg_catalog as $$
begin
 if who() is distinct from 'super' then raise exception 'Super Admin only';end if;
 return jsonb_build_object(
  'seat',(select jsonb_build_object('id',r.id,'active',p.active) from user_roles r join profiles p using(id) where role='admin'),
  'identities',array(select jsonb_build_object('subject',b.subject,'email',b.email,'state',b.state)
   from oauth_identity_bindings b left join user_roles r on r.id=b.actor
   where b.state='pending' or r.role='admin' order by b.created desc limit 100));
end$$;

create function public.ll120_admin_control(target uuid, operation text)
returns boolean language plpgsql security definer set search_path=ll120,pg_catalog as $$
declare superior uuid:=principal(); administrator uuid; binding oauth_identity_bindings;
begin
 if who() is distinct from 'super' then raise exception 'Super Admin only';end if;
 if not exists(select from gateway_sessions g join auth.sessions s on s.id=g.session_id
   where g.session_id=(current_setting('request.jwt.claims',true)::jsonb->>'session_id')::uuid and g.account=superior
     and s.created_at>now()-interval '10 minutes' and g.second_factor) then raise exception 'Sign in with a fresh authenticator code to continue';end if;
 select id into strict administrator from user_roles where role='admin';
 perform pg_advisory_xact_lock(120903);
 if operation in ('suspend_seat','restore_seat') then
  if target<>administrator then raise exception 'Invalid seat';end if;
  update profiles set active=(operation='restore_seat') where id=administrator;
  update gateway_sessions set expires_at=now() where account=administrator;
 else
  select * into strict binding from oauth_identity_bindings where subject=target for update;
  if operation='approve' and binding.state='pending' and binding.actor is null
    and exists(select from google_verified(target) i where i.provider_subject=binding.google_subject and i.verified_email=binding.email)
    and not exists(select from oauth_owner where expected_email=binding.email)
    and not exists(select from oauth_identity_bindings where actor=administrator and state in ('approved','suspended')) then
    update oauth_identity_bindings set actor=administrator,state='approved',changed=now() where subject=target;
  elsif operation='suspend' and binding.actor=administrator and binding.state='approved' then
    update oauth_identity_bindings set state='suspended',changed=now() where subject=target;
  elsif operation='restore' and binding.actor=administrator and binding.state='suspended' then
    update oauth_identity_bindings set state='approved',changed=now() where subject=target;
  elsif operation='revoke' and (binding.actor=administrator or (binding.actor is null and binding.state='pending')) then
    update oauth_identity_bindings set state='revoked',changed=now() where subject=target;
  else raise exception 'Invalid administrator transition';end if;
  update gateway_sessions set expires_at=now() where subject=target;
 end if;
 insert into audit_logs(actor,op,target) values(superior,'admin_'||operation,target);
 return true;
end$$;
revoke all on function ll120.google_verified(uuid) from public,anon,authenticated;
revoke all on function public.ll120_oauth_role(text,boolean),public.ll120_oauth_grant(text,boolean,bigint),
 public.ll120_admin_identities(),public.ll120_admin_control(uuid,text) from public,anon;
grant execute on function public.ll120_oauth_role(text,boolean),public.ll120_oauth_grant(text,boolean,bigint),
 public.ll120_admin_identities(),public.ll120_admin_control(uuid,text) to authenticated;
revoke all on function public.ll120_set_oauth_owner(text,text) from public,authenticated;
grant execute on function public.ll120_set_oauth_owner(text,text) to anon;
notify pgrst,'reload schema';
