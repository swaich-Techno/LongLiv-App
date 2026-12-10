-- LongLiv Assist v0.4.0 - remaining consent/shift and fixed-rate rules.

alter table public.services add constraint services_fixed_20_percent_commission check (commission_bps = 2000);
create unique index tracking_one_active_per_consent on public.tracking_sessions(consent_id) where state='active';
create unique index tracking_one_active_per_shift on public.tracking_sessions(shift_id) where state='active';

create or replace function public.start_provider_shift()
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_profile uuid:=public.current_profile_id(); v_provider uuid; v_shift uuid;
begin
  select id into v_provider from public.providers where profile_id=v_profile and active and verification_status='approved';
  if not found then raise exception 'active verified provider required' using errcode='42501'; end if;
  if exists(select 1 from public.provider_shifts where provider_id=v_provider and ended_at is null) then raise exception 'provider already has an active shift'; end if;
  insert into public.provider_shifts(provider_id,started_at,started_by) values(v_provider,now(),v_profile) returning id into v_shift;
  perform private.write_audit('start','provider_shift',v_shift::text,null,jsonb_build_object('provider_id',v_provider));
  return v_shift;
end; $$;

create or replace function public.end_provider_shift(p_shift_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_profile uuid:=public.current_profile_id();
begin
  update public.provider_shifts s set ended_at=now()
  where s.id=p_shift_id and s.ended_at is null and exists(select 1 from public.providers p where p.id=s.provider_id and (p.profile_id=v_profile or public.has_role('admin')));
  if not found then raise exception 'active owned shift required' using errcode='42501'; end if;
  update public.tracking_sessions set state='ended',ended_at=now() where shift_id=p_shift_id and state='active';
  perform private.write_audit('end','provider_shift',p_shift_id::text,null,jsonb_build_object('ended_at',now()));
end; $$;

create or replace function public.revoke_tracking_consent(p_consent_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.tracking_consents set revoked_at=now()
  where id=p_consent_id and customer_profile_id=public.current_profile_id() and revoked_at is null;
  if not found then raise exception 'active owned consent required' using errcode='42501'; end if;
  update public.tracking_sessions set state='revoked',ended_at=now() where consent_id=p_consent_id and state in ('active','paused','pending_consent');
  perform private.write_audit('revoke','tracking_consent',p_consent_id::text,null,jsonb_build_object('revoked_at',now()));
end; $$;

revoke all on function public.start_provider_shift() from public;
revoke all on function public.end_provider_shift(uuid) from public;
revoke all on function public.revoke_tracking_consent(uuid) from public;
grant execute on function public.start_provider_shift(),public.end_provider_shift(uuid),public.revoke_tracking_consent(uuid) to authenticated;
revoke insert,update,delete on public.provider_shifts from anon,authenticated;
revoke select,insert,update,delete on public.provider_payout_accounts from anon,authenticated;

-- Denied phone lookups return NULL after recording the denial. Raising an
-- exception here would roll back the very access log needed for investigation.
create or replace function public.reveal_booking_phone(p_booking_id uuid, p_reason text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare v_booking public.bookings%rowtype; v_actor uuid:=public.current_profile_id(); v_provider_profile uuid; v_contact public.private_contacts%rowtype; v_key text:=current_setting('app.settings.contact_encryption_key',true);
begin
  if v_actor is null then return null; end if;
  select * into v_booking from public.bookings where id=p_booking_id;
  if not found then return null; end if;
  select profile_id into v_provider_profile from public.providers where id=v_booking.provider_id;
  if v_booking.state not in ('paid','working','review','confirmed') or not (v_actor=v_provider_profile or public.has_role('admin')) then
    insert into public.contact_access_logs(actor_profile_id,subject_profile_id,booking_id,reason,was_revealed)
    values(v_actor,v_booking.customer_profile_id,p_booking_id,p_reason,false);
    return null;
  end if;
  select * into v_contact from public.private_contacts where profile_id=v_booking.customer_profile_id;
  if not found or coalesce(v_key,'')='' then
    insert into public.contact_access_logs(actor_profile_id,subject_profile_id,booking_id,reason,was_revealed)
    values(v_actor,v_booking.customer_profile_id,p_booking_id,p_reason,false);
    return null;
  end if;
  insert into public.contact_access_logs(actor_profile_id,subject_profile_id,booking_id,reason,was_revealed)
  values(v_actor,v_booking.customer_profile_id,p_booking_id,p_reason,true);
  return pgp_sym_decrypt(v_contact.phone_ciphertext,v_key);
end; $$;

create or replace function private.freeze_lab_commission()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'lab commission beneficiary and amount are immutable';
end; $$;
create trigger lab_commission_immutable before update or delete on public.lab_commissions for each row execute function private.freeze_lab_commission();
