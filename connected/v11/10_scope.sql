set local search_path=ll11,pg_catalog;
-- The original trigger still handles all v1 registrations. Tagged v1.1 accounts
-- must not silently acquire access to the older client directory.
create or replace function ll.register() returns trigger language plpgsql security definer set search_path=ll,pg_catalog as $$
begin
 if new.raw_user_meta_data->>'cohort'='practical11' then return new; end if;
 insert into profiles(id) values(new.id);
 insert into user_roles(id,role) values(new.id,case when new.raw_user_meta_data->>'workspace'='provider' then 'provider' else 'client' end);
 return new;
end$$;
create table archive(id boolean primary key default true check(id), snapshot jsonb not null, archived_at timestamptz default now());
-- Only the known v1 synthetic order, related postings and the verified lab test.
insert into archive(snapshot)
select jsonb_build_object('booking',b,'events', (select jsonb_agg(e) from ll.booking_events e where e.booking=b.id),
 'payments',(select jsonb_agg(p) from ll.payments p where p.booking=b.id),
 'payouts',(select jsonb_agg(p) from ll.payouts p where p.booking=b.id),
 'approvals',(select jsonb_agg(a) from ll.financial_approvals a join ll.payout_requests f on f.id=a.request where f.booking=b.id),
 'commission',(select jsonb_agg(c) from ll.commission_ledger c where c.booking=b.id),
 'journal',(select jsonb_agg(j) from ll.financial_journals j where j.ref=b.id or j.ref in (select f.id from ll.payout_requests f where f.booking=b.id)),
 'lab',(select jsonb_agg(l) from ll.lab_commissions l where l.amount=2000 and (select count(*) from ll.lab_commissions)=1))
from ll.bookings b join auth.users u on u.id=b.client where b.id='18d2c2b3-d09c-4007-9b70-25b425f11cfd'
 and u.email like 'demo-client-%@longliv.test' and b.status='Released' and b.total=120000;

create table collection_profiles(seat int primary key check(seat in (1,2)),partner text unique not null);
insert into collection_profiles values(1,'Harkirat Singh'),(2,'Gurpreet Singh Benipal');
create table rotation_versions(
 version bigint generated always as identity primary key, prior bigint references rotation_versions,
 holder1 text not null, holder2 text not null, upi1 text, upi2 text,
 start_day date not null, first_seat int not null references collection_profiles,
 override_day date, override_seat int references collection_profiles,
 pilot boolean not null, ownership_checked boolean not null,reviewed boolean not null,
 maker uuid not null references user_roles, created timestamptz not null default now(),
 check(upi1 is null or upi1 ~ '^[a-z0-9._-]{2,80}@[a-z0-9]{2,32}$'),
 check(upi2 is null or upi2 ~ '^[a-z0-9._-]{2,80}@[a-z0-9]{2,32}$'),
 check(upi1 is distinct from upi2 or upi1 is null),
 check(length(holder1) between 2 and 70 and length(holder2) between 2 and 70),
 check((override_day is null)=(override_seat is null)),check(override_day>=start_day),
 check(not pilot or (upi1 is not null and upi2 is not null and ownership_checked and reviewed)));
create table rotation_approvals(version bigint primary key references rotation_versions,checker uuid not null references user_roles,approved boolean not null,created timestamptz default now());
-- Disjoint from payment_orders, which records the final charge at payment.
create table checkout_orders(id uuid primary key default gen_random_uuid(), booking uuid not null references bookings,
 version bigint not null references rotation_versions,seat int not null references collection_profiles,
 holder text not null, destination text not null, amount bigint not null check(amount>0),
 created timestamptz default now(),expires timestamptz default now()+interval '15 min');
create index checkout_booking on checkout_orders(booking,created);
create table payment_refs(order_id uuid primary key references checkout_orders,ref text unique not null check(ref ~ '^[A-Z0-9]{10,35}$'),submitted timestamptz default now());
create table verification_events(order_id uuid references payment_refs,stage text check(stage in ('Matched','Verified','Incorrect','Failed','Disputed')),
 actor uuid not null references user_roles,evidence text not null check(length(evidence) between 4 and 140),
 observed bigint not null check(observed>=0),created timestamptz default now(),primary key(order_id,stage));
create unique index one_final on verification_events(order_id) where stage<>'Matched';
create table collections(booking uuid primary key references payments(booking),seat int not null references collection_profiles,
 mode text not null check(mode in ('Simulation','Manual')), amount bigint not null, day date not null,
 order_id uuid unique references checkout_orders,created timestamptz default now());
create table settlements(id uuid primary key default gen_random_uuid(),sender int not null references collection_profiles,
 amount bigint not null check(amount between 1 and 1000000000),ref text unique not null check(ref ~ '^[A-Z0-9_-]{8,40}$'),
 maker uuid not null references user_roles,created timestamptz default now());
create table settlement_approvals(request uuid primary key references settlements,checker uuid not null references user_roles,created timestamptz default now());
create table closings(day date primary key, report jsonb not null,actor uuid references user_roles,created timestamptz default now());
create table payout_signals(booking uuid primary key references bookings,provider uuid references providers,created timestamptz default now());
do $$declare t text;begin
foreach t in array array['archive','collection_profiles','rotation_versions','rotation_approvals','checkout_orders','payment_refs','verification_events','collections','settlements','settlement_approvals','closings','payout_signals'] loop
execute format('alter table ll11.%I enable row level security',t);
execute format('create trigger immutable before update or delete on ll11.%I for each row execute function ll11.immutable()',t);
end loop;end$$;
revoke all on all tables in schema ll11 from public,anon,authenticated;
create function ist(at_time timestamptz default now()) returns date language sql stable as $$ select (at_time at time zone 'Asia/Kolkata')::date $$;
create function turn(day date,anchor date,first_seat int) returns int language sql immutable strict as $$
 select case when day<anchor then null when (day-anchor)%2=0 then first_seat else 3-first_seat end $$;
create function config_at(day date) returns ll11.rotation_versions language sql stable set search_path=ll11,pg_catalog as $$
 select v.* from rotation_versions v join rotation_approvals a using(version)
 where a.approved and ist(a.created)<=day and v.start_day<=day order by version desc limit 1 $$;
create function seat_at(day date) returns int language sql stable set search_path=ll11,pg_catalog as $$
 select case when v.override_day=day then v.override_seat else turn(day,v.start_day,v.first_seat) end from config_at(day) v $$;
-- Independent deployment lock. No app role or configuration request can release real funds.
create function pilot_permitted() returns boolean language sql immutable as $$select false$$;
create function masked(v text) returns text language sql immutable strict as $$select left(v,1)||'••••@'||split_part(v,'@',2)$$;
create function myseat() returns int language sql stable set search_path=ll11,pg_catalog as $$
 select p.seat from user_roles u join collection_profiles p using(partner) where u.id=auth.uid() and u.role=who() $$;
