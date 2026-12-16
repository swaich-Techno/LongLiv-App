-- Verified login aliases retain the canonical financial partner record.
create table ll120.management_members (
 email text primary key check(email=lower(email) and length(email) between 4 and 254),
 seat int not null references ll120.collection_profiles,
 role text not null check(role in ('admin','super')),
 operational_only boolean not null,
 subject uuid unique references auth.users,
 state text not null default 'invited' check(state in ('invited','pending','approved','suspended','revoked')),
 check((seat=1 and role='super' and not operational_only)
    or (seat=1 and role='admin' and operational_only)
    or (seat=2 and role='admin' and not operational_only))
);
alter table ll120.management_members enable row level security;
revoke all on ll120.management_members from public,anon,authenticated;
alter table ll120.gateway_sessions add column management_role text check(management_role in ('admin','super'));

create function ll120.gateway_check(proof text) returns void
language plpgsql stable set search_path=ll120,pg_catalog as $$
begin
 if proof is null or not exists(select from gateway_keys where digest=encode(sha256(convert_to(proof,'UTF8')),'hex'))
 then raise exception 'Gateway required' using errcode='42501';end if;
end$$;
revoke all on function ll120.gateway_check(text) from public,anon,authenticated;

create function public.ll120_seed_management(proof text, invites jsonb) returns integer
language plpgsql security definer set search_path=ll120,pg_catalog as $$
begin
 perform gateway_check(proof);
 if jsonb_typeof(invites)<>'array' or jsonb_array_length(invites)<>3
    or exists(select from jsonb_to_recordset(invites) as r(email text, seat int, role text, operational_only boolean)
        where r.role='super' and not exists(select from oauth_owner where expected_email=lower(r.email))) then
  raise exception 'Management invitation list does not match the authorised owner';
 end if;
 insert into management_members(email,seat,role,operational_only)
 select lower(email),seat,role,operational_only
 from jsonb_to_recordset(invites) as r(email text, seat int, role text, operational_only boolean)
 on conflict(email) do nothing;
 if (select count(*) from management_members m join
      jsonb_to_recordset(invites) as r(email text, seat int, role text, operational_only boolean)
      on m.email=lower(r.email) and m.role=r.role and m.seat=r.seat and m.operational_only=r.operational_only)<>3 then
  raise exception 'Management invitation conflicts with an existing assignment';
 end if;
 return 3;
end$$;
revoke all on function public.ll120_seed_management(text,jsonb) from public,authenticated;
grant execute on function public.ll120_seed_management(text,jsonb) to anon;

create function public.ll120_management_context(proof text, google_callback boolean)
returns jsonb language plpgsql security definer set search_path=ll120,pg_catalog as $$
declare member management_members; uid uuid:=auth.uid();
 sid uuid:=(current_setting('request.jwt.claims',true)::jsonb->>'session_id')::uuid;
begin
 perform gateway_check(proof);
 select m.* into member from management_members m join auth.users u on lower(u.email)=m.email
 join auth.sessions s on s.user_id=u.id and s.id=sid
 where u.id=uid and u.email_confirmed_at is not null and coalesce(u.banned_until,now())<=now()
 and s.created_at>now()-interval '10 minutes' for update of m;
 if not found then return null;end if;
 if member.state in ('suspended','revoked') or (member.subject is not null and member.subject<>uid)
 then return jsonb_build_object('status','denied');end if;
 if not exists(select from google_verified(uid) v where v.verified_email=member.email)
 then return jsonb_build_object('status','activation');end if;
 if member.state='invited' then
  if not google_callback then return jsonb_build_object('status','activation');end if;
  update management_members set subject=uid,state=case when role='super' then 'approved' else 'pending' end
   where email=member.email returning * into member;
  insert into audit_logs(actor,op,target)
   select r.id,'activate_verified_management',uid from user_roles r join collection_profiles p using(partner)
   where p.seat=member.seat;
 end if;
 if member.state='pending' then return jsonb_build_object('status','pending');end if;
 if not exists(select from user_roles r join profiles p using(id) join collection_profiles c using(partner)
    where c.seat=member.seat and p.active) then return jsonb_build_object('status','denied');end if;
 return jsonb_build_object('status','approved','role',member.role,'subject',uid);
end$$;
revoke all on function public.ll120_management_context(text,boolean) from public,anon;
grant execute on function public.ll120_management_context(text,boolean) to authenticated;

create function public.ll120_grant_management(proof text) returns boolean
language plpgsql security definer set search_path=ll120,pg_catalog as $$
declare member management_members; context jsonb; actor uuid;
 claims jsonb:=current_setting('request.jwt.claims',true)::jsonb;
begin
 context:=public.ll120_management_context(proof,false);
 if context->>'status' is distinct from 'approved' or claims->>'aal' is distinct from 'aal2'
 or not exists(select from jsonb_array_elements(coalesce(claims->'amr','[]')) as methods(m)
  where m->>'method' in ('totp','mfa/totp') and (m->>'timestamp')::bigint>=extract(epoch from now()-interval '2 minutes'))
 then raise exception 'Fresh management authenticator required' using errcode='42501';end if;
 select * into strict member from management_members where subject=auth.uid() and state='approved';
 select r.id into strict actor from user_roles r join profiles p using(id) join collection_profiles c using(partner)
 where c.seat=member.seat and p.active;
 insert into gateway_sessions(session_id,account,expires_at,second_factor,subject,management_role)
 values((claims->>'session_id')::uuid,actor,least(to_timestamp((claims->>'exp')::bigint),now()+interval '30 minutes'),
  true,auth.uid(),member.role) on conflict(session_id) do nothing;
 if not found then raise exception 'Use a fresh management session';end if;
 return true;
end$$;
revoke all on function public.ll120_grant_management(text) from public,anon;
grant execute on function public.ll120_grant_management(text) to authenticated;

create or replace function ll120.principal()
returns uuid language sql stable security definer set search_path=ll120,pg_catalog as $$
 select p.id from gateway_sessions g
 join profiles p on p.id=g.account join user_roles r on r.id=p.id
 join auth.sessions s on s.id=g.session_id join auth.users u on u.id=s.user_id
 where g.session_id=(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'session_id')::uuid
 and s.user_id=auth.uid() and coalesce(g.subject,g.account)=s.user_id and g.expires_at>now()
 and p.active and u.email_confirmed_at is not null and coalesce(u.banned_until,now())<=now()
 and (r.partner is null or g.second_factor)
 and case when g.management_role is not null then exists(
   select from management_members b join collection_profiles seat on seat.seat=b.seat
   join lateral google_verified(b.subject) i on i.verified_email=b.email
   where b.subject=s.user_id and seat.partner=r.partner and b.role=g.management_role and b.state='approved')
 when g.subject is null then true else exists(
   select from oauth_identity_bindings b join lateral google_verified(b.subject) i on i.provider_subject=b.google_subject
   where b.subject=s.user_id and b.actor=g.account and b.email=i.verified_email and b.state='approved') end
$$;
create or replace function ll120.who()
returns text language sql stable security definer set search_path=ll120,pg_catalog as $$
 select coalesce(g.management_role,r.role) from user_roles r
 join gateway_sessions g on g.account=r.id
 where r.id=principal() and g.session_id=(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'session_id')::uuid
$$;
create function ll120.operational_only() returns boolean language sql stable set search_path=ll120,pg_catalog as $$
 select exists(select from management_members m where m.subject=auth.uid() and m.operational_only and who()='admin')
$$;
revoke all on function ll120.operational_only() from public,anon,authenticated;
grant execute on function ll120.operational_only() to authenticated;
drop policy own_alerts on public.ll120_notifications;
create policy own_alerts on public.ll120_notifications for select to authenticated
 using(recipient=ll120.principal() and not ll120.operational_only());

create or replace function public.ll120_revoke() returns void
language plpgsql security definer set search_path=ll120,pg_catalog as $$
declare actor_id uuid:=principal();
begin
 if actor_id is null then raise exception 'Session unavailable';end if;
 if operational_only() then
  update gateway_sessions set expires_at=now() where subject=auth.uid() and account=actor_id;
 else
  perform close_shift(actor_id);
  update gateway_sessions set expires_at=now() where account=actor_id and expires_at>now();
 end if;
 insert into audit_logs(actor,op,target) values(actor_id,'revoke',auth.uid());
end$$;


-- The existing operational checks remain in force. Financial actions, account
-- controls, and private contact disclosures are outside the delegated scope.
alter function public.ll120_action(text,jsonb) rename to action_with_upi_gate;
alter function public.action_with_upi_gate(text,jsonb) set schema ll120;
revoke all on function ll120.action_with_upi_gate(text,jsonb) from public,anon,authenticated;
create function public.ll120_action(op text,d jsonb default '{}') returns jsonb
language plpgsql security definer set search_path=ll120,pg_catalog as $$
begin
 if operational_only() and op not in ('verify','release_provider','release_exception','place_review','support','resolve','offline')
 then raise exception 'Operational Admin access only' using errcode='42501';end if;
 return action_with_upi_gate(op,d);
end$$;
revoke all on function public.ll120_action(text,jsonb) from public,anon;
grant execute on function public.ll120_action(text,jsonb) to authenticated;

-- Expand only scheduling and service-address checks to operational staff.
do $$
declare body text:=pg_get_functiondef('ll120.action_before_upi_gate(text,jsonb)'::regprocedure);
begin
 if position('if not partner or a.booking is null' in body)=0
 or position(E'elsif op=\'place_review\' then\n  if not partner' in body)=0 then
  raise exception 'Unexpected operations function';
 end if;
 execute replace(replace(body,
  'if not partner or a.booking is null','if role_now not in (''admin'',''super'') or a.booking is null'),
  E'elsif op=\'place_review\' then\n  if not partner',E'elsif op=\'place_review\' then\n  if role_now not in (\'admin\',\'super\')');
end$$;
alter function public.ll120_read() rename to read_before_management_scope;
alter function public.read_before_management_scope() set schema ll120;
revoke all on function ll120.read_before_management_scope() from public,anon,authenticated;
create function public.ll120_read() returns jsonb language plpgsql security definer set search_path=ll120,pg_catalog as $$
declare
 data jsonb:=read_before_management_scope();
 allowed text;
begin
 if not operational_only() then return data;end if;
 data:=jsonb_set(data,'{me,operationalOnly}','true');
 foreach allowed in array array['payouts','journal','requests','ledger','reconciliation','lab','audit','alerts',
  'orders','collections','closings','settlements','versions','providerPayouts','destinationReviews','partnerUpiSupplied'] loop
  data:=jsonb_set(data,array[allowed],'[]'::jsonb);
 end loop;
 return data || jsonb_build_object(
  'places', array(select jsonb_build_object('id',p.id,'address',p.address,'locality',p.locality,'checked',p.checked,
   'latitude',p.latitude,'longitude',p.longitude,'accuracy',p.accuracy,
   'eligible',p.checked>now()-interval '30 days'
      and longliv_v12.assess_service_point('central-punjab',p.latitude,p.longitude,p.accuracy,p.locality)='within_geometry')
   from service_places p order by p.requested desc limit 50),
  'dispatch', array(select to_jsonb(a)||jsonb_build_object('help',h.reason,'response_due',h.response_due,'payment',case
   when b.status='Refunded' then 'Refunded'
   when exists(select from payments w where w.booking=b.id and w.amount=b.total) then 'Verified Simulation'
   when b.status='Accepted' then 'Pending' else 'Not Due' end)
   from assignments a join bookings b on b.id=a.booking left join release_assistance h using(booking)
   order by a.updated desc)
 );
end$$;
revoke all on function public.ll120_read() from public,anon;
grant execute on function public.ll120_read() to authenticated;

alter function public.ll120_admin_identities() rename to admin_identities_legacy;
alter function public.admin_identities_legacy() set schema ll120;
revoke all on function ll120.admin_identities_legacy() from public,anon,authenticated;
create function public.ll120_admin_identities() returns jsonb
language plpgsql stable security definer set search_path=ll120,pg_catalog as $$
declare result jsonb:=admin_identities_legacy();
begin
 return jsonb_set(result,'{identities}',(result->'identities')||coalesce((
  select jsonb_agg(jsonb_build_object('subject',m.subject,'email',m.email,'state',m.state,
    'operationalOnly',m.operational_only)) from management_members m where m.role='admin'
 ),'[]'::jsonb));
end$$;
revoke all on function public.ll120_admin_identities() from public,anon;
grant execute on function public.ll120_admin_identities() to authenticated;

alter function public.ll120_admin_control(uuid,text) rename to admin_control_legacy;
alter function public.admin_control_legacy(uuid,text) set schema ll120;
revoke all on function ll120.admin_control_legacy(uuid,text) from public,anon,authenticated;
create function public.ll120_admin_control(target uuid, operation text) returns boolean
language plpgsql security definer set search_path=ll120,pg_catalog as $$
declare member management_members;
begin
 if who() is distinct from 'super' then raise exception 'Super Admin only';end if;
 select * into member from management_members where subject=target and role='admin' for update;
 if not found then
  if operation='approve' and exists(select from management_members where seat=2) then
   raise exception 'Choose a verified management invitation';
  end if;
  return admin_control_legacy(target,operation);
 end if;
 if not exists(select from gateway_sessions g join auth.sessions s on s.id=g.session_id
  where g.session_id=(current_setting('request.jwt.claims',true)::jsonb->>'session_id')::uuid
  and s.created_at>now()-interval '10 minutes' and g.second_factor) then
  raise exception 'Sign in with a fresh authenticator code to continue';
 end if;
 if not ((operation='approve' and member.state='pending')
 or (operation='restore' and member.state='suspended')
 or (operation='suspend' and member.state='approved')
 or (operation='revoke' and member.state in ('pending','approved','suspended'))) then
  raise exception 'Invalid administrator transition';
 end if;
 update management_members set state=case when operation in ('restore','approve') then 'approved' when operation='suspend' then 'suspended' else 'revoked' end
 where subject=target;
 update gateway_sessions set expires_at=now() where subject=target and management_role is not null;
 insert into audit_logs(actor,op,target) values(principal(),'manage_verified_admin_'||operation,target);
 return true;
end$$;
revoke all on function public.ll120_admin_control(uuid,text) from public,anon;
grant execute on function public.ll120_admin_control(uuid,text) to authenticated;
notify pgrst,'reload schema';
