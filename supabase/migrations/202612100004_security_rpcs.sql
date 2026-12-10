-- LongLiv Assist v0.4.0 - deny-by-default RLS and authoritative RPCs.

create or replace function public.current_profile_id()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select p.id from public.profiles p where p.user_id = auth.uid() and p.is_active limit 1
$$;

create or replace function public.has_role(required_role public.app_role)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.profile_id = public.current_profile_id() and ur.role = required_role
  )
$$;

revoke all on function public.current_profile_id() from public;
revoke all on function public.has_role(public.app_role) from public;
grant execute on function public.current_profile_id() to authenticated, service_role;
grant execute on function public.has_role(public.app_role) to authenticated, service_role;

create or replace function private.write_audit(
  p_action text, p_entity_type text, p_entity_id text,
  p_old jsonb default null, p_new jsonb default null
) returns void
language sql volatile security definer
set search_path = ''
as $$
  insert into public.audit_logs(actor_profile_id, action, entity_type, entity_id, old_data, new_data)
  values (
    public.current_profile_id(), p_action, p_entity_type, p_entity_id,
    private.jsonb_without_sensitive(p_old), private.jsonb_without_sensitive(p_new)
  )
$$;

create or replace function private.require_partner()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.has_role('partner') or public.has_role('admin')) then
    raise exception 'partner role required' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.quote_service(p_service_id uuid)
returns table(provider_price_paise bigint, commission_paise bigint, customer_total_paise bigint, currency text)
language sql stable security definer set search_path = '' as $$
  select s.provider_price_paise,
         round(s.provider_price_paise::numeric * s.commission_bps / 10000)::bigint,
         s.provider_price_paise + round(s.provider_price_paise::numeric * s.commission_bps / 10000)::bigint,
         'INR'::text
  from public.services s
  join public.providers p on p.id = s.provider_id
  where s.id = p_service_id and s.active and p.active and p.verification_status = 'approved'
$$;

create or replace function public.create_booking(
  p_service_id uuid, p_location_id uuid, p_scheduled_start timestamptz, p_scheduled_end timestamptz
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_customer uuid := public.current_profile_id();
  v_service public.services%rowtype;
  v_booking_id uuid;
  v_commission bigint;
begin
  if v_customer is null or not public.has_role('customer') then
    raise exception 'customer authentication required' using errcode = '42501';
  end if;
  if p_scheduled_start <= now() or p_scheduled_end <= p_scheduled_start then
    raise exception 'invalid booking time';
  end if;
  select s.* into v_service from public.services s join public.providers p on p.id=s.provider_id
  where s.id=p_service_id and s.active and p.active and p.verification_status='approved' for share;
  if not found then raise exception 'service unavailable'; end if;
  if p_location_id is not null and not exists (
    select 1 from public.locations l where l.id=p_location_id and l.owner_profile_id=v_customer
  ) then raise exception 'location not owned by customer' using errcode='42501'; end if;
  v_commission := round(v_service.provider_price_paise::numeric * v_service.commission_bps / 10000)::bigint;
  insert into public.bookings(customer_profile_id,provider_id,service_id,location_id,scheduled_start,scheduled_end,
    provider_price_paise,commission_paise,customer_total_paise)
  values (v_customer,v_service.provider_id,v_service.id,p_location_id,p_scheduled_start,p_scheduled_end,
    v_service.provider_price_paise,v_commission,v_service.provider_price_paise+v_commission)
  returning id into v_booking_id;
  insert into public.booking_events(booking_id,to_state,actor_profile_id,reason)
  values(v_booking_id,'requested',v_customer,'booking created');
  insert into public.commission_ledger(booking_id,provider_price_paise,commission_bps,commission_paise,customer_total_paise)
  values(v_booking_id,v_service.provider_price_paise,v_service.commission_bps,v_commission,v_service.provider_price_paise+v_commission);
  perform private.write_audit('create','booking',v_booking_id::text,null,jsonb_build_object('state','requested'));
  return v_booking_id;
end;
$$;

create or replace function public.transition_booking(p_booking_id uuid, p_to_state public.booking_state, p_reason text default null)
returns public.booking_state
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_booking public.bookings%rowtype;
  v_actor uuid := public.current_profile_id();
  v_provider_profile uuid;
  v_allowed boolean := false;
begin
  select * into v_booking from public.bookings where id=p_booking_id for update;
  if not found then raise exception 'booking not found'; end if;
  select profile_id into v_provider_profile from public.providers where id=v_booking.provider_id;
  v_allowed := case
    when v_booking.state='requested' and p_to_state='accepted' then v_actor=v_provider_profile or public.has_role('admin')
    when v_booking.state='paid' and p_to_state='working' then v_actor=v_provider_profile or public.has_role('admin')
    when v_booking.state='working' and p_to_state='review' then v_actor=v_provider_profile or public.has_role('admin')
    when v_booking.state='review' and p_to_state='confirmed' then v_actor=v_booking.customer_profile_id or public.has_role('admin')
    when v_booking.state in ('requested','accepted') and p_to_state='cancelled' then v_actor=v_booking.customer_profile_id or v_actor=v_provider_profile or public.has_role('admin')
    else false end;
  if not v_allowed then raise exception 'invalid or unauthorized transition % -> %', v_booking.state, p_to_state using errcode='42501'; end if;
  update public.bookings set state=p_to_state where id=p_booking_id;
  insert into public.booking_events(booking_id,from_state,to_state,actor_profile_id,reason)
  values(p_booking_id,v_booking.state,p_to_state,v_actor,p_reason);
  perform private.write_audit('state_transition','booking',p_booking_id::text,
    jsonb_build_object('state',v_booking.state),jsonb_build_object('state',p_to_state));
  return p_to_state;
end;
$$;

create or replace function public.create_simulation_payment_order(p_booking_id uuid, p_idempotency_key text)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_booking public.bookings%rowtype; v_id uuid;
begin
  select * into v_booking from public.bookings where id=p_booking_id for update;
  if not found or v_booking.customer_profile_id <> public.current_profile_id() then raise exception 'booking unavailable' using errcode='42501'; end if;
  if v_booking.state <> 'accepted' then raise exception 'booking must be accepted'; end if;
  insert into public.payment_orders(booking_id,amount_paise,idempotency_key)
  values(p_booking_id,v_booking.customer_total_paise,p_idempotency_key)
  on conflict(idempotency_key) do nothing returning id into v_id;
  if v_id is null then
    select po.id into v_id from public.payment_orders po where po.idempotency_key=p_idempotency_key
      and po.booking_id=p_booking_id and po.amount_paise=v_booking.customer_total_paise;
    if v_id is null then raise exception 'idempotency key already belongs to another payment order'; end if;
  end if;
  return v_id;
end;
$$;

create or replace function public.capture_simulation_payment(p_payment_order_id uuid)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_order public.payment_orders%rowtype; v_payment uuid; v_ref text;
begin
  select * into v_order from public.payment_orders where id=p_payment_order_id for update;
  if not found then raise exception 'payment order not found'; end if;
  if not (public.has_role('partner') or public.has_role('admin')) then raise exception 'partner role required' using errcode='42501'; end if;
  if v_order.state='captured' then select id into v_payment from public.payments where payment_order_id=v_order.id and state='captured' limit 1; return v_payment; end if;
  if v_order.state <> 'created' then raise exception 'payment order is not capturable'; end if;
  v_ref := 'sim_pay_' || replace(gen_random_uuid()::text,'-','');
  insert into public.payments(payment_order_id,external_reference,amount_paise,state,captured_at)
  values(v_order.id,v_ref,v_order.amount_paise,'captured',now()) returning id into v_payment;
  update public.payment_orders set state='captured' where id=v_order.id;
  insert into public.payment_events(payment_order_id,provider_event_id,event_type,payload)
  values(v_order.id,v_ref,'simulation.payment.captured',jsonb_build_object('amount_paise',v_order.amount_paise));
  perform public.transition_booking(v_order.booking_id,'paid','simulation payment captured');
  return v_payment;
end;
$$;

create or replace function public.request_provider_payout(p_booking_id uuid, p_note text default null)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_booking public.bookings%rowtype; v_provider public.providers%rowtype; v_beneficiary text; v_request uuid; v_approval uuid;
begin
  perform private.require_partner();
  select * into v_booking from public.bookings where id=p_booking_id for update;
  if not found or v_booking.state <> 'confirmed' then raise exception 'confirmed booking required'; end if;
  select * into v_provider from public.providers where id=v_booking.provider_id;
  select beneficiary_ref into v_beneficiary from public.provider_payout_accounts where provider_id=v_provider.id and active for share;
  if v_beneficiary is null then raise exception 'provider beneficiary missing'; end if;
  insert into public.payout_requests(provider_id,booking_id,amount_paise,beneficiary_ref,requested_by)
  values(v_provider.id,v_booking.id,v_booking.provider_price_paise,v_beneficiary,public.current_profile_id())
  returning id into v_request;
  insert into public.financial_approvals(action_type,subject_type,subject_id,frozen_amount_paise,frozen_beneficiary_ref,maker_profile_id,maker_note)
  values('provider_payout','payout_request',v_request,v_booking.provider_price_paise,v_beneficiary,public.current_profile_id(),p_note)
  returning id into v_approval;
  perform private.write_audit('maker_submit','financial_approval',v_approval::text,null,jsonb_build_object('subject_id',v_request,'amount_paise',v_booking.provider_price_paise));
  return v_approval;
end;
$$;

create or replace function public.check_financial_approval(p_approval_id uuid, p_approve boolean, p_note text default null)
returns public.approval_state language plpgsql volatile security definer set search_path = '' as $$
declare v_approval public.financial_approvals%rowtype; v_request public.payout_requests%rowtype; v_state public.approval_state;
begin
  perform private.require_partner();
  select * into v_approval from public.financial_approvals where id=p_approval_id for update;
  if not found or v_approval.state <> 'pending' then raise exception 'pending approval not found'; end if;
  if v_approval.maker_profile_id=public.current_profile_id() then raise exception 'maker cannot check own request' using errcode='42501'; end if;
  if v_approval.action_type='provider_payout' then
    select * into v_request from public.payout_requests where id=v_approval.subject_id for share;
    if not found or v_request.amount_paise<>v_approval.frozen_amount_paise or v_request.beneficiary_ref<>v_approval.frozen_beneficiary_ref then
      raise exception 'frozen payout details mismatch';
    end if;
  end if;
  v_state := case when p_approve then 'approved'::public.approval_state else 'rejected'::public.approval_state end;
  update public.financial_approvals set state=v_state,checker_profile_id=public.current_profile_id(),checker_note=p_note,checked_at=now() where id=p_approval_id;
  if v_approval.action_type='provider_payout' then
    update public.payout_requests set state=case when p_approve then 'approved'::public.payout_state else 'cancelled'::public.payout_state end where id=v_approval.subject_id;
  end if;
  perform private.write_audit('checker_decision','financial_approval',p_approval_id::text,jsonb_build_object('state','pending'),jsonb_build_object('state',v_state));
  return v_state;
end;
$$;

create or replace function public.execute_simulation_payout(p_approval_id uuid)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_approval public.financial_approvals%rowtype; v_request public.payout_requests%rowtype; v_payout uuid; v_ref text;
begin
  perform private.require_partner();
  select * into v_approval from public.financial_approvals where id=p_approval_id for update;
  if not found or v_approval.state <> 'approved' or v_approval.action_type <> 'provider_payout' then raise exception 'approved payout required'; end if;
  select * into v_request from public.payout_requests where id=v_approval.subject_id for update;
  if v_request.amount_paise<>v_approval.frozen_amount_paise or v_request.beneficiary_ref<>v_approval.frozen_beneficiary_ref then raise exception 'frozen payout details mismatch'; end if;
  v_ref := 'sim_payout_' || replace(gen_random_uuid()::text,'-','');
  insert into public.payouts(payout_request_id,approval_id,external_reference,amount_paise,beneficiary_ref,state,paid_at)
  values(v_request.id,v_approval.id,v_ref,v_request.amount_paise,v_request.beneficiary_ref,'paid',now()) returning id into v_payout;
  update public.payout_requests set state='paid' where id=v_request.id;
  update public.financial_approvals set state='executed',executed_at=now() where id=v_approval.id;
  update public.bookings set state='released' where id=v_request.booking_id and state='confirmed';
  if not found then raise exception 'booking is not confirmable for release'; end if;
  insert into public.booking_events(booking_id,from_state,to_state,actor_profile_id,reason)
  values(v_request.booking_id,'confirmed','released',public.current_profile_id(),'approved simulation payout');
  perform private.write_audit('execute_simulation','payout',v_payout::text,null,jsonb_build_object('approval_id',v_approval.id,'amount_paise',v_request.amount_paise));
  return v_payout;
end;
$$;

create or replace function private.freeze_financial_fields()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.frozen_amount_paise is distinct from new.frozen_amount_paise or old.frozen_beneficiary_ref is distinct from new.frozen_beneficiary_ref
     or old.maker_profile_id is distinct from new.maker_profile_id or old.subject_id is distinct from new.subject_id then
    raise exception 'approval subject, maker, amount and beneficiary are immutable';
  end if;
  return new;
end; $$;
create trigger financial_approval_frozen before update on public.financial_approvals for each row execute function private.freeze_financial_fields();

create or replace function private.freeze_payout_request()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.amount_paise is distinct from new.amount_paise or old.beneficiary_ref is distinct from new.beneficiary_ref
     or old.booking_id is distinct from new.booking_id or old.provider_id is distinct from new.provider_id then
    raise exception 'payout amount, beneficiary, booking and provider are immutable';
  end if;
  return new;
end; $$;
create trigger payout_request_frozen before update on public.payout_requests for each row execute function private.freeze_payout_request();

create or replace function public.set_own_private_contact(p_phone_e164 text, p_email text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_profile uuid:=public.current_profile_id(); v_key text:=current_setting('app.settings.contact_encryption_key',true);
begin
  if v_profile is null then raise exception 'authentication required' using errcode='42501'; end if;
  if p_phone_e164 !~ '^\\+[1-9][0-9]{7,14}$' then raise exception 'invalid E.164 phone'; end if;
  if coalesce(v_key,'')='' then raise exception 'contact encryption is not configured'; end if;
  insert into public.private_contacts(profile_id,phone_ciphertext,phone_last4,email_ciphertext)
  values(v_profile,pgp_sym_encrypt(p_phone_e164,v_key),right(p_phone_e164,4),case when p_email is null then null else pgp_sym_encrypt(p_email,v_key) end)
  on conflict(profile_id) do update set phone_ciphertext=excluded.phone_ciphertext,phone_last4=excluded.phone_last4,email_ciphertext=excluded.email_ciphertext,updated_at=now();
  perform private.write_audit('update','private_contact',v_profile::text,null,jsonb_build_object('phone_last4',right(p_phone_e164,4)));
end; $$;

create or replace function public.reveal_booking_phone(p_booking_id uuid, p_reason text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare v_booking public.bookings%rowtype; v_actor uuid:=public.current_profile_id(); v_provider_profile uuid; v_contact public.private_contacts%rowtype; v_key text:=current_setting('app.settings.contact_encryption_key',true);
begin
  select * into v_booking from public.bookings where id=p_booking_id;
  select profile_id into v_provider_profile from public.providers where id=v_booking.provider_id;
  if not found or v_booking.state not in ('paid','working','review','confirmed')
     or not (v_actor=v_provider_profile or public.has_role('admin')) then
    insert into public.contact_access_logs(actor_profile_id,subject_profile_id,booking_id,reason,was_revealed)
    values(v_actor,coalesce(v_booking.customer_profile_id,v_actor),p_booking_id,p_reason,false);
    raise exception 'contact access denied' using errcode='42501';
  end if;
  select * into v_contact from public.private_contacts where profile_id=v_booking.customer_profile_id;
  if not found or coalesce(v_key,'')='' then raise exception 'contact unavailable'; end if;
  insert into public.contact_access_logs(actor_profile_id,subject_profile_id,booking_id,reason,was_revealed)
  values(v_actor,v_booking.customer_profile_id,p_booking_id,p_reason,true);
  return pgp_sym_decrypt(v_contact.phone_ciphertext,v_key);
end; $$;

create or replace function public.grant_tracking_consent(p_booking_id uuid)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_booking public.bookings%rowtype; v_id uuid;
begin
  select * into v_booking from public.bookings where id=p_booking_id;
  if not found or v_booking.customer_profile_id<>public.current_profile_id() then raise exception 'customer booking required' using errcode='42501'; end if;
  insert into public.tracking_consents(customer_profile_id,provider_id,booking_id) values(v_booking.customer_profile_id,v_booking.provider_id,v_booking.id) returning id into v_id;
  return v_id;
end; $$;

create or replace function public.start_tracking_session(p_consent_id uuid, p_shift_id uuid)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_consent public.tracking_consents%rowtype; v_shift public.provider_shifts%rowtype; v_provider_profile uuid; v_id uuid;
begin
  select * into v_consent from public.tracking_consents where id=p_consent_id and revoked_at is null for share;
  select * into v_shift from public.provider_shifts where id=p_shift_id and ended_at is null for share;
  if v_consent.id is null or v_shift.id is null or v_consent.provider_id<>v_shift.provider_id then raise exception 'active consent and shift required'; end if;
  select profile_id into v_provider_profile from public.providers where id=v_shift.provider_id;
  if public.current_profile_id()<>v_provider_profile and not public.has_role('admin') then raise exception 'provider required' using errcode='42501'; end if;
  if not exists(select 1 from public.bookings where id=v_consent.booking_id and state in ('paid','working')) then raise exception 'active paid booking required'; end if;
  insert into public.tracking_sessions(consent_id,shift_id,state,started_at) values(v_consent.id,v_shift.id,'active',now()) returning id into v_id;
  return v_id;
end; $$;

create or replace function public.append_tracking_point(p_session_id uuid,p_latitude numeric,p_longitude numeric,p_accuracy_meters numeric default null)
returns bigint language plpgsql volatile security definer set search_path = '' as $$
declare v_session public.tracking_sessions%rowtype; v_consent public.tracking_consents%rowtype; v_shift public.provider_shifts%rowtype; v_provider_profile uuid; v_location uuid; v_id bigint;
begin
  select * into v_session from public.tracking_sessions where id=p_session_id and state='active' for share;
  select * into v_consent from public.tracking_consents where id=v_session.consent_id and revoked_at is null for share;
  select * into v_shift from public.provider_shifts where id=v_session.shift_id and ended_at is null for share;
  select profile_id into v_provider_profile from public.providers where id=v_shift.provider_id;
  if v_session.id is null or v_consent.id is null or v_shift.id is null or public.current_profile_id()<>v_provider_profile then raise exception 'tracking requires provider, consent and active shift' using errcode='42501'; end if;
  select id into v_location from public.locations where owner_profile_id=v_provider_profile and label='Live tracking' limit 1;
  if v_location is null then insert into public.locations(owner_profile_id,label) values(v_provider_profile,'Live tracking') returning id into v_location; end if;
  insert into public.location_history(location_id,latitude,longitude,accuracy_meters,source)
  values(v_location,p_latitude,p_longitude,p_accuracy_meters,'tracking_session:'||p_session_id::text) returning id into v_id;
  return v_id;
end; $$;

create or replace function public.register_login_attempt(p_subject_hash text,p_success boolean,p_max_attempts integer default 5,p_window_minutes integer default 15)
returns timestamptz language plpgsql volatile security definer set search_path = '' as $$
declare v_claim_role text:=coalesce(current_setting('request.jwt.claim.role',true),''); v_window timestamptz; v_blocked timestamptz;
begin
  if v_claim_role<>'service_role' then raise exception 'service role required' using errcode='42501'; end if;
  if p_subject_hash !~ '^[0-9a-f]{64}$' then raise exception 'subject must be SHA-256'; end if;
  v_window:=date_trunc('minute',now()) - make_interval(mins => (extract(minute from now())::integer % p_window_minutes));
  insert into public.login_rate_limits(subject_hash,window_started_at,attempt_count,blocked_until)
  values(p_subject_hash,v_window,case when p_success then 0 else 1 end,null)
  on conflict(subject_hash,window_started_at) do update set attempt_count=case when p_success then 0 else public.login_rate_limits.attempt_count+1 end,last_attempt_at=now()
  returning blocked_until into v_blocked;
  if not p_success then
    update public.login_rate_limits set blocked_until=case when attempt_count>=p_max_attempts then now()+make_interval(mins=>p_window_minutes) else blocked_until end
    where subject_hash=p_subject_hash and window_started_at=v_window returning blocked_until into v_blocked;
  end if;
  return v_blocked;
end; $$;

revoke all on function public.quote_service(uuid) from public;
revoke all on function public.create_booking(uuid,uuid,timestamptz,timestamptz) from public;
revoke all on function public.transition_booking(uuid,public.booking_state,text) from public;
revoke all on function public.create_simulation_payment_order(uuid,text) from public;
revoke all on function public.capture_simulation_payment(uuid) from public;
revoke all on function public.request_provider_payout(uuid,text) from public;
revoke all on function public.check_financial_approval(uuid,boolean,text) from public;
revoke all on function public.execute_simulation_payout(uuid) from public;
revoke all on function public.set_own_private_contact(text,text) from public;
revoke all on function public.reveal_booking_phone(uuid,text) from public;
revoke all on function public.grant_tracking_consent(uuid) from public;
revoke all on function public.start_tracking_session(uuid,uuid) from public;
revoke all on function public.append_tracking_point(uuid,numeric,numeric,numeric) from public;
revoke all on function public.register_login_attempt(text,boolean,integer,integer) from public;
grant execute on function public.quote_service(uuid) to anon,authenticated;
grant execute on function public.create_booking(uuid,uuid,timestamptz,timestamptz), public.transition_booking(uuid,public.booking_state,text),
 public.create_simulation_payment_order(uuid,text), public.capture_simulation_payment(uuid), public.request_provider_payout(uuid,text),
 public.check_financial_approval(uuid,boolean,text), public.execute_simulation_payout(uuid), public.set_own_private_contact(text,text),
 public.reveal_booking_phone(uuid,text), public.grant_tracking_consent(uuid), public.start_tracking_session(uuid,uuid),
 public.append_tracking_point(uuid,numeric,numeric,numeric) to authenticated;
grant execute on function public.register_login_attempt(text,boolean,integer,integer) to service_role;

-- RLS is enabled for every public table. A table without an explicit policy is
-- intentionally inaccessible through Supabase's exposed roles.
do $$ declare r record; begin
  for r in select tablename from pg_tables where schemaname='public' loop
    execute format('alter table public.%I enable row level security',r.tablename);
    execute format('alter table public.%I force row level security',r.tablename);
  end loop;
end $$;

create policy profiles_self_select on public.profiles for select to authenticated using (id=public.current_profile_id());
create policy profiles_self_update on public.profiles for update to authenticated using (id=public.current_profile_id()) with check (id=public.current_profile_id() and user_id=auth.uid());
create policy roles_self_select on public.user_roles for select to authenticated using (profile_id=public.current_profile_id());
create policy providers_active_read on public.providers for select to anon,authenticated using (active and verification_status='approved');
create policy provider_owner_read on public.providers for select to authenticated using (profile_id=public.current_profile_id());
create policy services_active_read on public.services for select to anon,authenticated using (active and exists(select 1 from public.providers p where p.id=provider_id and p.active and p.verification_status='approved'));
create policy locations_owner_all on public.locations for all to authenticated using(owner_profile_id=public.current_profile_id()) with check(owner_profile_id=public.current_profile_id());
create policy bookings_parties_read on public.bookings for select to authenticated using (
  customer_profile_id=public.current_profile_id() or exists(select 1 from public.providers p where p.id=provider_id and p.profile_id=public.current_profile_id()) or public.has_role('partner') or public.has_role('admin'));
create policy booking_events_parties_read on public.booking_events for select to authenticated using (
  exists(select 1 from public.bookings b left join public.providers p on p.id=b.provider_id where b.id=booking_id and (b.customer_profile_id=public.current_profile_id() or p.profile_id=public.current_profile_id() or public.has_role('partner') or public.has_role('admin'))));
create policy booking_drafts_owner_all on public.booking_drafts for all to authenticated using(customer_profile_id=public.current_profile_id()) with check(customer_profile_id=public.current_profile_id());
create policy conversation_member_read on public.conversations for select to authenticated using(exists(select 1 from public.conversation_members cm where cm.conversation_id=id and cm.profile_id=public.current_profile_id() and cm.left_at is null));
create policy conversation_members_read on public.conversation_members for select to authenticated using(exists(select 1 from public.conversation_members self where self.conversation_id=conversation_id and self.profile_id=public.current_profile_id() and self.left_at is null));
create policy messages_member_read on public.messages for select to authenticated using(exists(select 1 from public.conversation_members cm where cm.conversation_id=conversation_id and cm.profile_id=public.current_profile_id() and cm.left_at is null));
create policy messages_member_insert on public.messages for insert to authenticated with check(sender_profile_id=public.current_profile_id() and exists(select 1 from public.conversation_members cm where cm.conversation_id=conversation_id and cm.profile_id=public.current_profile_id() and cm.left_at is null));
create policy notifications_owner_read on public.notifications for select to authenticated using(recipient_profile_id=public.current_profile_id());
create policy ratings_authenticated_read on public.ratings for select to authenticated using(true);
create policy ratings_customer_insert on public.ratings for insert to authenticated with check(customer_profile_id=public.current_profile_id() and exists(select 1 from public.bookings b where b.id=booking_id and b.customer_profile_id=public.current_profile_id() and b.provider_id=provider_id and b.state in ('confirmed','released')));
create policy ai_runs_owner_read on public.ai_runs for select to authenticated using(profile_id=public.current_profile_id());

-- Explicit table grants: RPCs own all mutations to business-critical tables.
revoke insert,update,delete on public.bookings,public.booking_events,public.payment_orders,public.payments,public.payout_requests,
 public.payouts,public.financial_approvals,public.commission_ledger,public.journals,public.journal_entries,public.private_contacts,
 public.contact_access_logs,public.tracking_consents,public.tracking_sessions,public.location_history,public.audit_logs,
 public.security_events,public.login_rate_limits from anon,authenticated;
