-- Dedicated synthetic staging only. Never attach triggers to an existing shared Auth project.
begin;
create schema ll;
revoke all on schema ll from public,anon,authenticated;
set local search_path=ll,public,extensions;
create table profiles(id uuid primary key references auth.users, code text unique not null default ('LL-'||upper(left(gen_random_uuid()::text,8))), name text not null default 'Member' check(name ~ '^[^0-9@+]{1,48}$'),active boolean not null default true,created timestamptz default now());
create table user_roles(id uuid primary key references profiles,role text not null check(role in ('client','provider','admin','super')),partner text unique,check((role in ('admin','super')) = (partner is not null)),check(partner is null or (partner='Harkirat Singh' and role='super') or (partner='Gurpreet Singh Benipal' and role='admin')));
create table private_contacts(id uuid primary key references profiles,phone text not null check(phone ~ '^[+]?[0-9]{8,15}$'));
create table services(id uuid primary key default gen_random_uuid(),title text unique not null);
insert into services(title) values('Day Care Helper'),('Physiotherapy'),('Driver with taxi'),('Driver only');
create table providers(id uuid primary key references profiles, service uuid not null references services, fee bigint not null check(fee between 100 and 100000000 and fee%10=0), experience int not null check(experience between 0 and 80),radius int not null check(radius between 1 and 300), daily boolean not null, verified boolean default false not null, state text not null default 'Offline' check(state in ('Available','Assigned','Travelling','Arrived','Working','On break','Offline')));
create table provider_verifications(id uuid primary key default gen_random_uuid(),provider uuid references providers not null, verifier uuid references profiles not null, checklist jsonb not null, checked timestamptz default now());
create table provider_agreements(lang text primary key, version text not null, hash text unique not null);
insert into provider_agreements values('EN','1.0','0c055d094a1155c192a7b39762906ab468718d043563d05ea38799866234d157'),('PA','1.0','7c85e9db075b8da9594a2ffc88ad2208950b7ffa46ceb56bc30d7ec6a6c3d680');
create table agreement_acceptances(provider uuid references providers,version text, hash text references provider_agreements(hash),accepted timestamptz default now(),primary key(provider,version));
create table availability(id uuid primary key default gen_random_uuid(), provider uuid references providers not null,starts timestamptz not null, ends timestamptz not null, check(ends>starts and ends<=starts+interval '24 hours'),unique(provider,starts));
create table provider_shifts(id uuid primary key default gen_random_uuid(),provider uuid references providers not null,started timestamptz default now(),ended timestamptz);
create unique index one_shift on provider_shifts(provider) where ended is null;
create table tracking_consents(shift uuid primary key references provider_shifts, granted timestamptz default now(),revoked timestamptz);
create table tracking_sessions(shift uuid primary key references tracking_consents,started timestamptz default now(),stopped timestamptz);
create table provider_locations(shift uuid primary key references tracking_sessions, lat float8 not null check(lat between -90 and 90),lon float8 not null check(lon between -180 and 180),accuracy float8 not null check(accuracy between 0 and 100000), recorded timestamptz default now());
create table bookings(id uuid primary key default gen_random_uuid(),client uuid not null references profiles,provider uuid not null references providers, service uuid not null references services, starts timestamptz not null,fee bigint not null check(fee>0 and fee%10=0),charge bigint generated always as (fee/5) stored,total bigint generated always as (fee+fee/5) stored,status text not null default 'Requested' check(status in ('Requested','Accepted','Paid','Working','Review','Confirmed','Released','Cancelled','Rejected','Refunded')),created timestamptz default now(),check(client<>provider));
create index provider_schedule on bookings(provider,starts);
create index client_schedule on bookings(client,starts);
create table booking_events(id uuid primary key default gen_random_uuid(),booking uuid references bookings not null,actor uuid references profiles not null,status text not null,starts timestamptz not null,created timestamptz default now());
create table conversations(id uuid primary key default gen_random_uuid(),booking uuid unique references bookings,owner uuid unique references profiles,check(num_nonnulls(booking,owner)=1));
create table messages(id uuid primary key default gen_random_uuid(),thread uuid not null references conversations, sender uuid not null references profiles,body text not null check(length(body) between 1 and 500 and body !~ '[0-9@+੦-੯]'), created timestamptz default now());
create table payment_orders(booking uuid primary key references bookings, total bigint not null, mode text default 'Simulation', created timestamptz default now());
create table payments(id uuid primary key default gen_random_uuid(), booking uuid unique not null references payment_orders,amount bigint not null check(amount>0), created timestamptz default now());
create table payout_requests(id uuid primary key default gen_random_uuid(),kind text not null check(kind in ('Payout','Refund','Expense','Withdrawal','Distribution','Beneficiary','Adjustment')),booking uuid references bookings,amount bigint not null check(amount between 1 and 1000000000), memo text not null check(length(memo) between 1 and 120 and memo !~ '[0-9@+]'),maker uuid references user_roles not null,created timestamptz default now(),unique(booking),check((kind in ('Payout','Refund'))=(booking is not null)));
create table financial_approvals(request uuid primary key references payout_requests,checker uuid references user_roles not null,created timestamptz default now());
create table payouts(request uuid primary key references financial_approvals, booking uuid unique references bookings not null,amount bigint not null,created timestamptz default now());
create table commission_ledger(booking uuid primary key references bookings,gross bigint not null,harkirat bigint not null,gurpreet bigint not null, check(gross=harkirat+gurpreet and harkirat=gurpreet), created timestamptz default now());
-- Each row is one balanced debit/credit pair.
create table financial_journals(id uuid primary key default gen_random_uuid(),ref uuid not null, debit text not null, credit text not null,amount bigint not null check(amount>0),created timestamptz default now(),check(debit<>credit),unique(ref,debit,credit));
create table expenses(request uuid primary key references financial_approvals, amount bigint not null);
create table financial_adjustments(request uuid primary key references financial_approvals, amount bigint not null);
create table reconciliation_records(ref uuid primary key,expected bigint not null,actual bigint not null,created timestamptz default now());
create table lab_pickups(id uuid primary key default gen_random_uuid(),sample text not null check(sample in ('Blood','Urine')),fee bigint not null check(fee between 5 and 100000000 and fee%5=0),created timestamptz default now());
create table lab_commissions(pickup uuid primary key references lab_pickups,amount bigint not null,owner text default 'Harkirat Singh');
create table ratings(booking uuid primary key references bookings,stars int not null check(stars between 1 and 5));
create table complaints(id uuid primary key default gen_random_uuid(),booking uuid references bookings not null,author uuid references profiles not null,body text not null check(length(body) between 1 and 500 and body !~ '[0-9@+੦-੯]'),resolved boolean default false,created timestamptz default now());
create table audit_logs(id uuid primary key default gen_random_uuid(),actor uuid references profiles not null,op text not null,target uuid,reason text,created timestamptz default now());
create table login_rate_limits(key text primary key, started timestamptz not null, attempts int not null);
create table settings(id boolean primary key default true check(id), bookings_open boolean not null default true, require_mfa boolean default false,disabled_skills text[] default '{}');
insert into settings default values;
create table public.ll_notifications(id uuid primary key default gen_random_uuid(),recipient uuid not null references ll.profiles,event text not null, created timestamptz default now());
create index on public.ll_notifications(recipient,created);
alter table public.ll_notifications enable row level security;
revoke all on public.ll_notifications from public,anon,authenticated;
grant select on public.ll_notifications to authenticated;
alter publication supabase_realtime add table public.ll_notifications;
do $$declare t text;begin
for t in select tablename from pg_tables where schemaname='ll' loop
execute format('alter table ll.%I enable row level security',t);
end loop;end$$;
revoke all on all tables in schema ll from public,anon,authenticated;
create function ll.register() returns trigger language plpgsql security definer set search_path=ll,pg_catalog as $$
begin
 insert into profiles(id) values(new.id);
 insert into user_roles(id,role) values(new.id,case when new.raw_user_meta_data->>'workspace'='provider' then 'provider' else 'client' end);
 return new;
end$$;
create trigger ll_enroll after insert on auth.users for each row execute function ll.register();
create function ll.who() returns text language sql stable security definer set search_path=ll,pg_catalog as $$
select role from profiles join user_roles using(id) cross join settings
where profiles.id=auth.uid() and active
and (partner is null or not require_mfa or current_setting('request.jwt.claims',true)::json->>'aal'='aal2')
and exists(select 1 from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null and coalesce(u.banned_until,now())<=now())
$$;
create policy own_alerts on public.ll_notifications for select to authenticated using(recipient=auth.uid() and ll.who() is not null);
create function public.ll_limit(keys text[]) returns int language plpgsql security definer set search_path=ll,pg_catalog as $$
declare k text; l login_rate_limits; wait int:=0;
begin
foreach k in array keys loop
insert into login_rate_limits as t values(k,now(),1) on conflict(key) do update set
attempts=case when t.started<=now()-interval '15 min' then 1 else t.attempts+1 end,
started=case when t.started<=now()-interval '15 min' then now() else t.started end returning * into l;
if l.attempts>5 then wait:=greatest(wait,ceil(extract(epoch from l.started+interval '15 min'-now()))::int); end if;
end loop;return wait;end$$;
revoke all on function public.ll_limit from public,anon,authenticated;
grant execute on function public.ll_limit to service_role;
commit;
