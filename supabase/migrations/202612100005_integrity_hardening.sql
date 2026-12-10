-- LongLiv Assist v0.4.0 - accounting and audit hardening.

create table public.commission_allocations (
  id uuid primary key default gen_random_uuid(),
  commission_ledger_id uuid not null references public.commission_ledger(id) on delete restrict,
  beneficiary_profile_id uuid not null references public.profiles(id) on delete restrict,
  allocation_kind text not null default 'partner_gross' check (allocation_kind in ('partner_gross','platform','tax','adjustment')),
  amount_paise bigint not null check (amount_paise > 0),
  created_at timestamptz not null default now(),
  unique (commission_ledger_id, beneficiary_profile_id, allocation_kind)
);
create index commission_allocations_ledger_idx on public.commission_allocations(commission_ledger_id);
alter table public.commission_allocations enable row level security;
alter table public.commission_allocations force row level security;

create or replace function private.ensure_balanced_journal()
returns trigger language plpgsql set search_path = '' as $$
declare v_journal uuid:=coalesce(new.journal_id,old.journal_id); v_debits bigint; v_credits bigint;
begin
  select coalesce(sum(amount_paise) filter(where direction='debit'),0),
         coalesce(sum(amount_paise) filter(where direction='credit'),0)
    into v_debits,v_credits from public.journal_entries where journal_id=v_journal;
  if v_debits<>v_credits then raise exception 'journal % is not balanced: debit %, credit %',v_journal,v_debits,v_credits; end if;
  return null;
end; $$;
create constraint trigger journal_must_balance after insert or update or delete on public.journal_entries
deferrable initially deferred for each row execute function private.ensure_balanced_journal();

create or replace function private.audit_row_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_old jsonb; v_new jsonb; v_id text;
begin
  v_old:=case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) else null end;
  v_new:=case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) else null end;
  v_id:=coalesce(v_new->>'id',v_old->>'id',v_new->>'profile_id',v_old->>'profile_id','unknown');
  perform private.write_audit(lower(tg_op),tg_table_name,v_id,v_old,v_new);
  if tg_op='DELETE' then return old; end if;
  return new;
end; $$;

do $$ declare t text; begin
  foreach t in array array['providers','provider_payout_accounts','services','bookings','payment_orders','payments','payout_requests','payouts','financial_approvals','private_contacts','tracking_consents','tracking_sessions','beneficiary_changes'] loop
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function private.audit_row_change()',t,t);
  end loop;
end $$;

-- A maker/checker must be a partner. Administrative access alone is not enough.
create or replace function private.require_partner()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_role('partner') then
    raise exception 'partner role required' using errcode = '42501';
  end if;
end;
$$;

-- Add double-entry journals to payment capture and payout without changing the
-- public RPC signatures. These replacement definitions remain idempotent.
create or replace function public.capture_simulation_payment(p_payment_order_id uuid)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_order public.payment_orders%rowtype; v_booking public.bookings%rowtype; v_payment uuid; v_ref text; v_journal uuid;
begin
  select * into v_order from public.payment_orders where id=p_payment_order_id for update;
  if not found then raise exception 'payment order not found'; end if;
  if not public.has_role('partner') then raise exception 'partner role required' using errcode='42501'; end if;
  if v_order.state='captured' then select id into v_payment from public.payments where payment_order_id=v_order.id and state='captured' limit 1; return v_payment; end if;
  if v_order.state<>'created' then raise exception 'payment order is not capturable'; end if;
  select * into v_booking from public.bookings where id=v_order.booking_id;
  v_ref:='sim_pay_'||replace(gen_random_uuid()::text,'-','');
  insert into public.payments(payment_order_id,external_reference,amount_paise,state,captured_at)
  values(v_order.id,v_ref,v_order.amount_paise,'captured',now()) returning id into v_payment;
  update public.payment_orders set state='captured' where id=v_order.id;
  insert into public.payment_events(payment_order_id,provider_event_id,event_type,payload)
  values(v_order.id,v_ref,'simulation.payment.captured',jsonb_build_object('amount_paise',v_order.amount_paise));
  insert into public.journals(reference_type,reference_id,description) values('payment',v_payment,'Simulation customer payment captured') returning id into v_journal;
  insert into public.journal_entries(journal_id,account_code,direction,amount_paise) values
    (v_journal,'cash_simulation','debit',v_booking.customer_total_paise),
    (v_journal,'provider_payable','credit',v_booking.provider_price_paise);
  if v_booking.commission_paise>0 then
    insert into public.journal_entries(journal_id,account_code,direction,amount_paise)
    values(v_journal,'commission_revenue','credit',v_booking.commission_paise);
  end if;
  update public.bookings set state='paid' where id=v_order.booking_id and state='accepted';
  if not found then raise exception 'accepted booking required for payment capture'; end if;
  insert into public.booking_events(booking_id,from_state,to_state,actor_profile_id,reason)
  values(v_order.booking_id,'accepted','paid',public.current_profile_id(),'simulation payment captured');
  perform private.write_audit('state_transition','booking',v_order.booking_id::text,
    jsonb_build_object('state','accepted'),jsonb_build_object('state','paid'));
  return v_payment;
end;
$$;

create or replace function public.execute_simulation_payout(p_approval_id uuid)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_approval public.financial_approvals%rowtype; v_request public.payout_requests%rowtype; v_payout uuid; v_ref text; v_journal uuid;
begin
  perform private.require_partner();
  select * into v_approval from public.financial_approvals where id=p_approval_id for update;
  if not found or v_approval.state<>'approved' or v_approval.action_type<>'provider_payout' then raise exception 'approved payout required'; end if;
  select * into v_request from public.payout_requests where id=v_approval.subject_id for update;
  if v_request.amount_paise<>v_approval.frozen_amount_paise or v_request.beneficiary_ref<>v_approval.frozen_beneficiary_ref then raise exception 'frozen payout details mismatch'; end if;
  v_ref:='sim_payout_'||replace(gen_random_uuid()::text,'-','');
  insert into public.payouts(payout_request_id,approval_id,external_reference,amount_paise,beneficiary_ref,state,paid_at)
  values(v_request.id,v_approval.id,v_ref,v_request.amount_paise,v_request.beneficiary_ref,'paid',now()) returning id into v_payout;
  update public.payout_requests set state='paid' where id=v_request.id;
  update public.financial_approvals set state='executed',executed_at=now() where id=v_approval.id;
  update public.bookings set state='released' where id=v_request.booking_id and state='confirmed';
  if not found then raise exception 'booking is not confirmable for release'; end if;
  insert into public.booking_events(booking_id,from_state,to_state,actor_profile_id,reason)
  values(v_request.booking_id,'confirmed','released',public.current_profile_id(),'approved simulation payout');
  insert into public.journals(reference_type,reference_id,description) values('payout',v_payout,'Simulation provider payout') returning id into v_journal;
  insert into public.journal_entries(journal_id,account_code,direction,amount_paise) values
    (v_journal,'provider_payable','debit',v_request.amount_paise),
    (v_journal,'cash_simulation','credit',v_request.amount_paise);
  perform private.write_audit('execute_simulation','payout',v_payout::text,null,jsonb_build_object('approval_id',v_approval.id,'amount_paise',v_request.amount_paise));
  return v_payout;
end;
$$;

-- Prevent a commission breakdown from exceeding the booking's earned commission.
create or replace function private.check_commission_allocation()
returns trigger language plpgsql set search_path = '' as $$
declare v_total bigint; v_limit bigint;
begin
  select coalesce(sum(amount_paise),0) into v_total from public.commission_allocations where commission_ledger_id=new.commission_ledger_id and id<>new.id;
  select commission_paise into v_limit from public.commission_ledger where id=new.commission_ledger_id;
  if v_total+new.amount_paise>v_limit then raise exception 'commission allocations exceed earned commission'; end if;
  return new;
end; $$;
create trigger commission_allocation_limit before insert or update on public.commission_allocations for each row execute function private.check_commission_allocation();

revoke insert,update,delete on public.commission_allocations from anon,authenticated;
