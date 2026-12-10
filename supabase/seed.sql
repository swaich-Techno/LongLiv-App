-- Synthetic local/demo fixtures. No auth.users rows, passwords, real phone
-- numbers, email addresses, payment credentials, or production identifiers.

insert into public.profiles(id,display_name) values
  ('00000000-0000-4000-8000-000000000001','Demo Customer'),
  ('00000000-0000-4000-8000-000000000002','Demo Care Provider'),
  ('00000000-0000-4000-8000-000000000003','Demo Partner Maker'),
  ('00000000-0000-4000-8000-000000000004','Demo Partner Checker'),
  ('00000000-0000-4000-8000-000000000005','Harkirat (beneficiary only)')
on conflict(id) do nothing;

insert into public.user_roles(profile_id,role) values
  ('00000000-0000-4000-8000-000000000001','customer'),
  ('00000000-0000-4000-8000-000000000002','provider'),
  ('00000000-0000-4000-8000-000000000003','partner'),
  ('00000000-0000-4000-8000-000000000004','partner')
on conflict do nothing;

insert into public.providers(id,profile_id,legal_name,public_bio,verification_status,active)
values('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','Demo Care Services','Synthetic verified provider for local testing.','approved',true)
on conflict(id) do nothing;
insert into public.provider_payout_accounts(provider_id,beneficiary_ref)
values('10000000-0000-4000-8000-000000000001','sim_beneficiary_provider_001')
on conflict(provider_id) do nothing;

insert into public.provider_verifications(id,provider_id,status,notes,reviewed_at)
values('11000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','approved','Synthetic verification only.',now())
on conflict(id) do nothing;

insert into public.services(id,provider_id,name,description,provider_price_paise,commission_bps,duration_minutes)
values('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Demo Home Visit','Synthetic one-hour home-care visit.',100000,2000,60)
on conflict(id) do nothing;

insert into public.provider_availability(id,provider_id,weekday,starts_at,ends_at)
select ('21000000-0000-4000-8000-00000000000'||d)::uuid,'10000000-0000-4000-8000-000000000001',d,'09:00','17:00'
from generate_series(1,6) d on conflict(id) do nothing;

insert into public.provider_agreements(id,code,title)
values('22000000-0000-4000-8000-000000000001','provider-terms','Provider Terms') on conflict(id) do nothing;
insert into public.provider_agreement_versions(id,agreement_id,version,body_sha256,effective_at)
values('23000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001',1,repeat('0',64),now()) on conflict(id) do nothing;
insert into public.provider_agreement_acceptances(provider_id,agreement_version_id,accepted_by)
values('10000000-0000-4000-8000-000000000001','23000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002') on conflict do nothing;

insert into public.bookings(id,customer_profile_id,provider_id,service_id,state,scheduled_start,scheduled_end,provider_price_paise,commission_paise,customer_total_paise)
values('30000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','requested','2027-01-15 04:30:00+00','2027-01-15 05:30:00+00',100000,20000,120000)
on conflict(id) do nothing;
insert into public.booking_events(booking_id,to_state,reason)
select '30000000-0000-4000-8000-000000000001','requested','synthetic seed'
where not exists(select 1 from public.booking_events where booking_id='30000000-0000-4000-8000-000000000001');
insert into public.commission_ledger(id,booking_id,provider_price_paise,commission_bps,commission_paise,customer_total_paise)
values('31000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',100000,2000,20000,120000)
on conflict(id) do nothing;
insert into public.commission_allocations(id,commission_ledger_id,beneficiary_profile_id,amount_paise) values
 ('32000000-0000-4000-8000-000000000001','31000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003',10000),
 ('32000000-0000-4000-8000-000000000002','31000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000004',10000)
on conflict(id) do nothing;

insert into public.lab_pickups(id,booking_id,lab_name,pickup_reference,status)
values('40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Demo Diagnostics Lab','SIM-LAB-001','scheduled') on conflict(id) do nothing;
insert into public.lab_commissions(id,lab_pickup_id,gross_commission_paise,harkirat_beneficiary_ref,harkirat_share_paise)
values('41000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',5000,'sim_beneficiary_harkirat_only',5000) on conflict(id) do nothing;

insert into public.ai_models(id,provider,model_name,model_version)
values('50000000-0000-4000-8000-000000000001','simulation','no-network-demo','0.4.0') on conflict(id) do nothing;
