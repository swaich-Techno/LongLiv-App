-- Add the v1.2 operational layer only to the isolated ll120 schema.
set local search_path=ll120,pg_catalog;

-- User-submitted places await a manager's independent locality and coordinate check.
create table service_places (
 id uuid primary key default gen_random_uuid(),
 client uuid not null references profiles,
 address text not null check(length(address) between 8 and 200),
 latitude double precision not null check(latitude between -90 and 90),
 longitude double precision not null check(longitude between -180 and 180),
 accuracy double precision not null check(accuracy>0 and accuracy<=100),
 requested timestamptz not null default now(),
 reviewer uuid references user_roles,
 locality text,
 checked timestamptz,
 check(num_nonnulls(reviewer,locality,checked) in (0,3))
);
create table service_routes (
 booking uuid primary key references bookings,
 pickup uuid not null references service_places,
 destination uuid references service_places
);
create table coverage_interest (
 client uuid not null references profiles,
 locality text not null check(length(locality) between 2 and 80 and locality !~ '[0-9@+]'),
 requested timestamptz not null default now(),
 primary key(client,locality)
);
create table assignments (
 booking uuid primary key references bookings,
 provider uuid not null references providers,
 stage text not null check(stage in ('Accepted','En Route','Arrived','Working','Awaiting Management Release','Provider Released','Cancelled')),
 updated timestamptz not null default now(),
 released_at timestamptz,
 check((stage='Provider Released')=(released_at is not null))
);
create unique index one_dispatch on assignments(provider)
 where stage not in ('Provider Released','Cancelled');
create table assignment_events (
 id bigint generated always as identity primary key,
 booking uuid not null references assignments,
 actor uuid not null references profiles,
 event text not null,
 reason text,
 payment uuid references payments,
 at timestamptz not null default now()
);
create table release_assistance (
 booking uuid primary key references assignments,
 provider uuid not null references providers,
 reason text not null check(reason in ('Payment delay','Payment dispute','Unsafe location','Medical emergency','Shift completion','Technical problem','Other')),
 requested timestamptz not null default now(),
 response_due timestamptz not null default now() + interval '2 hours'
);

-- These profiles may contain phone-based IDs. Only responses with a constant
-- placeholder and, for the owner, the configured holder name are generated.
create table payout_destinations (
 id uuid primary key default gen_random_uuid(),
 provider uuid not null references providers,
 upi text not null check(upi ~ '^[a-z0-9._-]{2,80}@[a-z0-9]{2,32}$'),
 holder text not null check(length(holder) between 2 and 80),
 proposed timestamptz not null default now(),
 reviewer uuid references user_roles,
 checker uuid references user_roles,
 checked timestamptz,
 check(checker is null or (reviewer is not null and reviewer<>checker and checked is not null))
);
create index destination_latest on payout_destinations(provider,proposed desc,id);
create table provider_payouts (
 id uuid primary key default gen_random_uuid(),
 provider uuid not null references providers,
 requested timestamptz not null default now(),
 amount bigint not null check(amount>0),
 status text not null default 'Requested' check(status in ('Requested','Awaiting Approval','Approved','Processing','Settled','Rejected')),
 destination uuid references payout_destinations,
 simulated boolean not null default true check(simulated),
 maker uuid references user_roles,
 checker uuid references user_roles,
 settlement_reference text unique,
 check(checker is null or (maker is not null and maker<>checker)),
 check((status='Settled')=(settlement_reference is not null))
);
create table provider_payout_items (
 request uuid not null references provider_payouts,
 booking uuid not null references bookings,
 amount bigint not null check(amount>0),
 reserved boolean not null default true,
 primary key(request,booking)
);
create unique index one_payout_reservation on provider_payout_items(booking) where reserved;
create table provider_payout_events (
 id bigint generated always as identity primary key,
 request uuid not null references provider_payouts,
 actor uuid not null references profiles,
 status text not null,
 reason text,
 at timestamptz not null default now()
);

-- Real partner payment details can enter only through a protected operator
-- channel. These rows are proposals and never participate in payment routing.
create table partner_upi_proposals (
 seat int primary key references collection_profiles,
 upi text not null check(upi ~ '^[a-z0-9._-]{2,80}@[a-z0-9]{2,32}$'),
 supplied_at timestamptz not null default now()
);
do $$declare t text;begin
 foreach t in array array['service_places','service_routes','coverage_interest','assignments','assignment_events','release_assistance','payout_destinations','provider_payouts','provider_payout_items','provider_payout_events','partner_upi_proposals'] loop
 execute format('alter table ll120.%I enable row level security',t);
 execute format('revoke all on ll120.%I from public,anon,authenticated',t);
 end loop;
 foreach t in array array['service_routes','coverage_interest','assignment_events','release_assistance','provider_payout_events','partner_upi_proposals'] loop
 execute format('create trigger immutable before update or delete on ll120.%I for each row execute function ll120.immutable()',t);
 end loop;
end$$;

create function destination_current(p uuid) returns payout_destinations language sql stable set search_path=ll120,pg_catalog as $$
 select d from payout_destinations d where d.provider=p order by d.proposed desc,d.id desc limit 1
$$;

create function dispatch_ready(p uuid) returns boolean language sql stable set search_path=ll120,pg_catalog as $$
 select exists(select 1 from providers x join profiles y using(id) join provider_shifts s on s.provider=x.id
  where x.id=p and y.active and x.verified and x.state='Available' and s.ended is null)
 and not exists(select from assignments a where a.provider=p and a.stage not in ('Provider Released','Cancelled'))
 and not exists(select from bookings b where b.provider=p and b.status in ('Accepted','Paid','Working','Review','Confirmed')
  and not exists(select from assignments a where a.booking=b.id and a.stage in ('Provider Released','Cancelled')))
$$;

create function payout_eligible(p uuid) returns setof bookings language sql stable set search_path=ll120,pg_catalog as $$
 select b.* from bookings b join assignments a on a.booking=b.id
 join payment_orders o on o.booking=b.id join payments w on w.booking=b.id
 where b.provider=p and b.status='Confirmed' and a.stage='Provider Released'
   and w.amount=b.total and o.mode='Simulation'
   and not exists(select from payout_requests f where f.booking=b.id)
   and not exists(select from provider_payout_items i where i.booking=b.id and i.reserved)
$$;

-- A finite dispatch hold is distinct from any customer receivable. While
-- waiting the provider can go offline and revoke location consent at any time.
create function expire_release_assistance() returns void language plpgsql set search_path=ll120,pg_catalog as $$
declare pending record;
begin
 for pending in
  select a.booking,a.provider from assignments a join release_assistance h using(booking)
  where h.response_due <= now() and a.stage not in ('Provider Released','Cancelled')
  for update of a skip locked
 loop
  update assignments set stage='Provider Released',released_at=now(),updated=now() where booking=pending.booking;
  perform close_shift(pending.provider);
  insert into assignment_events(booking,actor,event,reason)
    values(pending.booking,pending.provider,'Deadline release','System released dispatch after unanswered assistance');
  insert into public.ll120_notifications(recipient,event)
    select id,'release_deadline' from user_roles where id=pending.provider or partner is not null;
 end loop;
end$$;
do $$begin
 if exists(select from pg_extension where extname='pg_cron') then
  perform cron.schedule('longliv120-release-expiry','*/5 * * * *','select ll120.expire_release_assistance()');
 end if;
end$$;

create function public.ll120_action(op text,d jsonb default '{}')
returns jsonb language plpgsql security definer set search_path=ll120,pg_catalog as $$
declare
 actor uuid:=auth.uid(); role_now text:=who(); partner boolean:=myseat() is not null;
 target_id uuid:=nullif(d->>'id','')::uuid; b bookings; a assignments;
 p provider_payouts; target payout_destinations; item record; legacy_id uuid;
 selected uuid[]; pickup service_places; destination service_places; action_result jsonb:='{}'; next_stage text;
 reference text; reason text:=trim(d->>'value');
begin
 if role_now is null then raise exception 'Session not approved';end if;
 if op in ('configure','decide','settle','sign_settlement','close','request','approve',
           'destination_review','destination_approve','payout_review','payout_approve',
           'payout_process','payout_settle','payout_reject')
 and partner and not exists(select from auth.sessions s join gateway_sessions g on g.session_id=s.id
    where s.user_id=actor and s.id=(current_setting('request.jwt.claims',true)::json->>'session_id')::uuid
      and s.created_at>now()-interval '10 minutes' and g.second_factor) then
   raise exception 'Sign in with a fresh authenticator code to continue';
 end if;
 if op in ('order','reference','review_payment') then raise exception 'Real payments are disabled for this deployment';end if;
 if op='request' and d->>'kind'='Payout' then raise exception 'Provider must request payout after operational release';end if;
 if op='payout_signal' then raise exception 'Use the provider payout request centre';end if;
 if op='approve' and exists(select from payout_requests f where f.id=target_id and f.kind='Payout') then raise exception 'Use provider payout approval';end if;
 if op in ('book','accept','reject','cancel','reschedule','start','finish','confirm','pay','release_provider','release_exception','release_help','en_route','arrive') then
  if op='book' then
   perform pg_advisory_xact_lock(hashtextextended(target_id::text,120));
   if not dispatch_ready(target_id) then raise exception 'Provider is unavailable for another assignment';end if;
   if role_now<>'client' then raise exception 'Client account required';end if;
   select * into pickup from service_places x where x.id=(d->>'pickup')::uuid and x.client=actor
     and x.checked>now()-interval '30 days';
   if pickup.id is null then raise exception 'Verified service address required';end if;
   if longliv_v12.assess_service_point('central-punjab',pickup.latitude,pickup.longitude,pickup.accuracy,pickup.locality)<>'within_geometry'
   then raise exception 'LongLiv is currently available in Samrala, Khanna, Payal, Doraha and selected nearby localities. We will expand our services soon.';end if;
   if exists(select from providers x join services s on s.id=x.service where x.id=target_id and s.title in ('Driver with taxi','Driver only')) then
     select * into destination from service_places x where x.id=(d->>'destination')::uuid and x.client=actor
       and x.checked>now()-interval '30 days';
     if destination.id is null or longliv_v12.assess_service_point('central-punjab',destination.latitude,destination.longitude,destination.accuracy,destination.locality)<>'within_geometry'
     then raise exception 'Verify a destination inside the service zone';end if;
   end if;
   action_result:=legacy_action(op,d);
   insert into service_routes(booking,pickup,destination) values((action_result->>'id')::uuid,pickup.id,destination.id);
   return action_result;
  end if;
  select * into strict b from bookings x where x.id=target_id and (partner or actor in(x.provider,x.client));
  perform pg_advisory_xact_lock(hashtextextended(b.provider::text,120));
  select * into strict b from bookings x where x.id=target_id for update;
  select * into a from assignments x where x.booking=target_id for update;
  if op='accept' then
   if role_now<>'provider' or actor<>b.provider or not dispatch_ready(actor) then raise exception 'Provider is unavailable for another assignment';end if;
   action_result:=legacy_action(op,d);
   insert into assignments(booking,provider,stage) values(target_id,b.provider,'Accepted')
   on conflict(booking) do update set stage='Accepted',updated=now() where assignments.stage='Cancelled';
   next_stage:='Accepted';
  elsif op in ('en_route','arrive') then
   if actor<>b.provider or not exists(select from provider_shifts s where s.provider=actor and s.ended is null)
      or (op='en_route' and a.stage is distinct from 'Accepted')
      or (op='arrive' and a.stage is distinct from 'En Route') then raise exception 'Invalid dispatch transition';end if;
   next_stage:=case op when 'en_route' then 'En Route' else 'Arrived' end;
   update providers x set state=case op when 'en_route' then 'Travelling' else 'Arrived' end where x.id=actor;
  elsif op='release_help' then
   if actor<>b.provider or a.booking is null or a.stage in ('Provider Released','Cancelled') then raise exception 'No active assignment';end if;
   insert into release_assistance(booking,provider,reason) values(target_id,actor,reason);
   -- Assistance never makes location sharing a condition of release.
   perform close_shift(actor);
   insert into assignment_events(booking,actor,event,reason) values(target_id,actor,'Release assistance',reason);
  elsif op in ('release_provider','release_exception') then
   if not partner or a.booking is null or a.stage in ('Provider Released','Cancelled') then raise exception 'No releasable assignment';end if;
   if op='release_provider' then
    if a.stage<>'Awaiting Management Release' or b.status<>'Confirmed'
       or not exists(select from payments w join payment_orders o using(booking) where w.booking=target_id and w.amount=b.total and o.mode='Simulation')
       or exists(select from complaints c where c.booking=target_id and not c.resolved) then raise exception 'Completion, payment and complaint review required';end if;
    reason:='Verified simulated payment and completion';
   elsif not exists(select from release_assistance h where h.booking=target_id)
      or reason is null or reason not in ('Payment delay','Payment dispute','Unsafe location','Medical emergency','Shift completion','Technical problem','Other') then
    raise exception 'Document an existing assistance request';
   end if;
   update assignments set stage='Provider Released',released_at=now(),updated=now() where booking=target_id;
   if op='release_exception' then perform close_shift(b.provider);end if;
   next_stage:='Provider Released';
  else
   if op='start' and a.stage is distinct from 'Arrived' then raise exception 'Record arrival before starting';end if;
   action_result:=legacy_action(op,d);
   if a.booking is not null and a.stage not in ('Provider Released','Cancelled') then
     next_stage:=case op when 'start' then 'Working' when 'finish' then 'Awaiting Management Release'
       when 'cancel' then 'Cancelled' when 'reschedule' then 'Cancelled' end;
   end if;
  end if;
  if next_stage is not null then
   update assignments set stage=next_stage,updated=now() where booking=target_id;
   insert into assignment_events(booking,actor,event,reason,payment)
    select target_id,actor,next_stage,case when op like 'release_%' then reason end,
           case when op='release_provider' then w.id end from (values (1)) unused(n)
    left join payments w on w.booking=target_id;
  end if;
  if op in ('release_provider','release_exception','release_help','en_route','arrive') then
   insert into public.ll120_notifications(recipient,event)
    select x.id,op from user_roles x where x.id in(b.client,b.provider) or x.partner is not null;
  end if;
  return action_result;
 end if;
 if op='submit_place' then
  if role_now<>'client' then raise exception 'Client account required';end if;
  insert into service_places(client,address,latitude,longitude,accuracy)
   values(actor,trim(d->>'address'),(d->>'latitude')::double precision,(d->>'longitude')::double precision,(d->>'accuracy')::double precision)
   returning service_places.id into target_id;
 elsif op='place_review' then
  if not partner then raise exception 'Partner access only';end if;
  select * into strict pickup from service_places x where x.id=target_id and x.checked is null for update;
  if longliv_v12.assess_service_point('central-punjab',pickup.latitude,pickup.longitude,pickup.accuracy,reason)<>'within_geometry'
    or d->>'confirmed' is distinct from 'verified' then raise exception 'Confirm a verified locality and position inside the active zone';end if;
  update service_places x set reviewer=actor,locality=reason,checked=now() where x.id=target_id;
  insert into public.ll120_notifications(recipient,event) values(pickup.client,op);
 elsif op='coverage_interest' then
  if role_now<>'client' then raise exception 'Client account required';end if;
  insert into coverage_interest(client,locality) values(actor,reason) on conflict do nothing;
 elsif op='payout_destination' then
  if role_now<>'provider' then raise exception 'Provider account required';end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text,120));
  insert into payout_destinations(provider,upi,holder) values(actor,lower(trim(d->>'upi')),trim(d->>'holder'));
 elsif op in ('destination_review','destination_approve') then
  if not partner then raise exception 'Partner access only';end if;
  select * into strict target from payout_destinations q where q.id=target_id;
  perform pg_advisory_xact_lock(hashtextextended(target.provider::text,120));
  select * into strict target from payout_destinations q where q.id=target_id for update;
  if (destination_current(target.provider)).id is distinct from target_id then raise exception 'Destination superseded';end if;
  if op='destination_review' and target.reviewer is null and reason='Ownership verified' then
   update payout_destinations set reviewer=actor where payout_destinations.id=target_id;
  elsif op='destination_approve' and target.reviewer is not null and target.reviewer<>actor and target.checker is null then
   update payout_destinations set checker=actor,checked=now() where payout_destinations.id=target_id;
  else raise exception 'Independent ownership review required';end if;
 elsif op='provider_payout' then
  if role_now<>'provider' then raise exception 'Provider account required';end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text,120));
  select array_agg(distinct value::uuid) into selected from jsonb_array_elements_text(coalesce(d->'bookings','[]'));
  if cardinality(selected)>30 then raise exception 'Choose up to thirty eligible bookings';end if;
  select array_agg(e.id) into selected from payout_eligible(actor) e where selected is null or e.id=any(selected)
    having selected is null or count(*)=cardinality(selected);
  if selected is null or cardinality(selected)>30 then raise exception 'Choose up to thirty eligible bookings';end if;
  target:=destination_current(actor);
  insert into provider_payouts(provider,amount,destination)
   select actor,sum(fee),case when target.checker is not null then target.id end from bookings x where x.id=any(selected)
   returning * into p;
  insert into provider_payout_items(request,booking,amount) select p.id,x.id,x.fee from bookings x where x.id=any(selected);
  insert into provider_payout_events(request,actor,status) values(p.id,actor,p.status);
  insert into public.ll120_notifications(recipient,event) select x.id,op from user_roles x where x.partner is not null;
  action_result:=jsonb_build_object('id',p.id);
 elsif op in ('payout_review','payout_approve','payout_process','payout_settle','payout_reject') then
  if not partner then raise exception 'Partner access only';end if;
  select * into strict p from provider_payouts q where q.id=target_id for update;
  perform pg_advisory_xact_lock(hashtextextended(p.provider::text,120));
  if op='payout_review' and p.status='Requested' then
   update provider_payouts q set maker=actor,status='Awaiting Approval' where q.id=target_id returning * into p;
  elsif op='payout_approve' and p.status='Awaiting Approval' and p.maker<>actor then
   update provider_payouts q set checker=actor,status='Approved' where q.id=target_id returning * into p;
  elsif op='payout_process' and p.status='Approved' then
   update provider_payouts q set status='Processing' where q.id=target_id returning * into p;
  elsif op='payout_reject' and p.status in ('Requested','Awaiting Approval','Approved','Processing') and reason in ('Correction required','Disputed earnings','Duplicate evidence') then
   update provider_payout_items set reserved=false where request=target_id;
   update provider_payouts q set status='Rejected' where q.id=target_id returning * into p;
  elsif op='payout_settle' and p.status='Processing' and p.checker=actor then
   -- Reuse the existing append-only booking-level settlement and journal
   -- rules. The maker is frozen by independent approval before settlement.
   reference:=upper(trim(d->>'ref'));
   if reference is null or reference !~ '^SIM-[A-Z0-9_-]{8,36}$' then raise exception 'Use a unique simulation reference';end if;
   if p.destination is distinct from (case when (destination_current(p.provider)).checker is not null then (destination_current(p.provider)).id end)
       or exists(select from payout_destinations t where t.provider=p.provider and t.proposed>p.requested) then
    raise exception 'Payout destination changed. Review a new request';end if;
   for item in select i.* from provider_payout_items i where request=target_id and reserved order by i.booking loop
    select * into strict b from bookings x where x.id=item.booking for update;
    if b.status<>'Confirmed' or b.fee<>item.amount
       or not exists(select from assignments x where x.booking=b.id and x.stage='Provider Released')
       or not exists(select from payment_orders x join payments w using(booking) where x.booking=b.id and x.mode='Simulation' and w.amount=b.total)
    then raise exception 'Booking is no longer eligible';end if;
    insert into payout_requests(kind,booking,amount,memo,maker) values('Payout',b.id,b.fee,'Provider requested simulation',p.maker) returning payout_requests.id into legacy_id;
    perform legacy_action('approve',jsonb_build_object('id',legacy_id));
   end loop;
   update provider_payouts q set status='Settled',settlement_reference=reference where q.id=target_id returning * into p;
  else raise exception 'Independent approval or current payout status required';end if;
  insert into provider_payout_events(request,actor,status,reason)
   values(p.id,actor,p.status,case when p.status='Rejected' then reason end);
  insert into public.ll120_notifications(recipient,event)
   select x.id,op from user_roles x where x.id=p.provider or x.partner is not null;
 else
  return legacy_action(op,d);
 end if;
 insert into audit_logs(actor,op,target) values(actor,op,coalesce(target_id,p.id));
 return action_result;
end$$;
revoke all on function public.ll120_action(text,jsonb) from public,anon;
grant execute on function public.ll120_action(text,jsonb) to authenticated;

create function public.ll120_read() returns jsonb language plpgsql stable security definer set search_path=ll120,pg_catalog as $$
declare
 viewer uuid:=auth.uid(); role_now text:=who(); manager boolean:=myseat() is not null;
 base jsonb; own_destination payout_destinations;
begin
 base:=legacy_read();
 if role_now='client' then
  base:=base||jsonb_build_object('providers',array(
    select p from jsonb_array_elements(base->'providers') p where dispatch_ready((p->>'id')::uuid)));
 end if;
 if role_now='provider' then own_destination:=destination_current(viewer);end if;
 return base||jsonb_build_object(
  'pilot12',true,
  'coverage', (select to_jsonb(z) || jsonb_build_object('localities',array(
    select to_jsonb(l) from longliv_v12.service_localities l where l.zone_id=z.zone_id and l.version=z.version order by l.name))
   from longliv_v12.service_zone_versions z where z.zone_id='central-punjab' order by z.version desc limit 1),
  'places',array(select jsonb_build_object('id',x.id,'address',x.address,'locality',x.locality,'checked',x.checked,
    'eligible',x.checked>now()-interval '30 days' and longliv_v12.assess_service_point('central-punjab',x.latitude,x.longitude,x.accuracy,x.locality)='within_geometry',
    'latitude',case when manager then x.latitude end,'longitude',case when manager then x.longitude end,'accuracy',case when manager then x.accuracy end)
    from service_places x where manager or x.client=viewer order by x.requested desc limit 50),
  'dispatch',array(select to_jsonb(a)||jsonb_build_object('help',h.reason,'response_due',h.response_due,'payment',case
    when b.status='Refunded' then 'Refunded' when exists(select from payments w where w.booking=b.id and w.amount=b.total) then 'Verified Simulation'
    when b.status='Accepted' then 'Pending' else 'Not Due' end)
    from assignments a join bookings b on a.booking=b.id left join release_assistance h using(booking)
    where manager or viewer in(b.provider,b.client) order by a.updated desc),
  'providerPayouts',array(select (to_jsonb(q)-'destination')||jsonb_build_object(
    'destination',case when q.destination is not null then 'Verified UPI · masked' else 'Simulation only' end,
    'bookings',array(select i.booking from provider_payout_items i where i.request=q.id order by i.booking),
    'provider_code',p.code)
    from provider_payouts q join profiles p on p.id=q.provider where manager or q.provider=viewer order by q.requested desc),
  'eligibleItems',case when role_now='provider' then array(select jsonb_build_object('id',e.id,'fee',e.fee) from payout_eligible(viewer)e) else '{}'::jsonb[] end,
  'providerUpi',case when own_destination.id is not null then jsonb_build_object('holder',own_destination.holder,'masked','••••','verified',own_destination.checker is not null) end,
  'destinationReviews',case when manager then array(select jsonb_build_object('id',d.id,'provider',p.code,'holder',d.holder,
   'masked','••••','reviewer',d.reviewer,'checker',d.checker) from providers v join profiles p using(id)
    cross join lateral destination_current(v.id) d where d.id is not null) else '{}'::jsonb[] end,
  'partnerUpiSupplied',case when manager then array(select seat from partner_upi_proposals order by seat) else '{}'::int[] end
 );
end$$;
revoke all on function public.ll120_read() from public,anon;
grant execute on function public.ll120_read() to authenticated;

-- Internal functions must never form a second action route.
revoke all on function legacy_action(text,jsonb),legacy_read(),dispatch_ready(uuid),destination_current(uuid),
 payout_eligible(uuid),expire_release_assistance() from public,anon,authenticated;
notify pgrst,'reload schema';

-- One-time restricted staging intake. A private proposal is never an
-- approved rotation destination or a payment order.
create function public.ll120_stage_partner_upi(proof text, first_upi text, second_upi text)
returns boolean language plpgsql security definer set search_path=ll120,pg_catalog as $$
begin
 if not exists(select from gateway_keys where digest=encode(sha256(convert_to(proof,'UTF8')),'hex'))
    or first_upi is not distinct from second_upi then raise exception 'Staging request denied';end if;
 perform pg_advisory_xact_lock(120812);
 if exists(select from partner_upi_proposals) then raise exception 'Staging proposals already supplied';end if;
 insert into partner_upi_proposals(seat,upi) values(1,lower(trim(first_upi))),(2,lower(trim(second_upi)));
 return true;
end$$;
revoke all on function public.ll120_stage_partner_upi(text,text,text) from public,authenticated;
grant execute on function public.ll120_stage_partner_upi(text,text,text) to anon;
notify pgrst,'reload schema';
