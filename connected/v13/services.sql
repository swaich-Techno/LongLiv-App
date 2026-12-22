-- Simulation only. Keep existing service UUIDs, prices, agreements and ledger entries.
set local search_path=ll120,pg_catalog;
do $$
declare body text := pg_get_functiondef('ll120.action_before_upi_gate(text,jsonb)'::regprocedure);
begin
 if position('Driver with taxi' in body)=0 or position('Driver only' in body)=0 then
  raise exception 'Review existing driver route guard before migration';
 end if;
 execute replace(replace(body,'Driver with taxi','Driver with Taxi'),'Driver only','Driver Only');
end$$;
update services set title='Day Carer' where title='Day Care Helper';
update services set title='Driver with Taxi' where title='Driver with taxi';
update services set title='Driver Only' where title='Driver only';
insert into services(title) values('Blood Sample Collection') on conflict(title) do nothing;

-- Earlier consent covered management only. It cannot grant a client access.
alter table tracking_consents add column share_assigned_client boolean not null default false;

-- Providers retain multiple offers and choose one dispatch category per shift.
create table service_offers(
 provider uuid references providers, service uuid references services,
 fee bigint not null check(fee between 100 and 100000000 and fee%10=0),
 experience int not null check(experience between 0 and 80),
 minutes int not null check(minutes in (60,120,240,480)),
 reviewer uuid references profiles, reviewed timestamptz,
 primary key(provider,service)
);
insert into service_offers(provider,service,fee,experience,minutes)
 select id,service,fee,experience,60 from providers;

create table visit_terms(
 booking uuid primary key references bookings,
 kind text not null check(kind in ('Hourly','Daily care','Consultation','Follow-up','One-way','Round trip','Daily hire','Journey','Collection')),
 minutes int not null check(minutes in (60,120,240,480)),
 laboratory text check(laboratory='Benipal Laboratory'),
 sample uuid unique,
 check((kind='Collection')=(sample is not null) and (kind='Collection')=(laboratory is not null))
);
create table custody_events(
 sample uuid references visit_terms(sample),
 stage text not null check(stage in ('Collected','Handed over')),
 actor uuid not null references profiles, recorded timestamptz not null default clock_timestamp(),
 primary key(sample,stage)
);
create table booking_retries(
 client uuid references profiles, request_id uuid, booking uuid unique not null references bookings,
 parameters jsonb not null, primary key(client,request_id)
);
do $$declare t text;
begin
 foreach t in array array['service_offers','visit_terms','custody_events','booking_retries'] loop
  execute format('alter table ll120.%I enable row level security',t);
  execute format('revoke all on ll120.%I from public,anon,authenticated',t);
  if t<>'service_offers' then
   execute format('create trigger immutable before update or delete on ll120.%I for each row execute function ll120.immutable()',t);
  end if;
 end loop;
end$$;

-- Recheck every interval inside the existing per-client and per-provider locks.
create or replace function ll120.slot(c uuid,p uuid,s timestamptz,ignore_id uuid) returns void
language plpgsql set search_path=ll120,pg_catalog as $$
declare duration interval;
begin
 perform pg_advisory_xact_lock(hashtextextended(c::text,1));
 perform pg_advisory_xact_lock(hashtextextended(p::text,2));
 duration:=make_interval(mins=>coalesce(
  (select minutes from visit_terms where booking=ignore_id),
  (select o.minutes from service_offers o join providers x on x.id=o.provider and x.service=o.service
   where x.id=p and ignore_id is null),60));
 if s is null or s<=now() or not exists(select from availability where provider=p and starts<=s and ends>=s+duration)
 or exists(select from bookings b left join visit_terms v on v.booking=b.id
  where b.id is distinct from ignore_id and (b.client=c or b.provider=p)
  and b.status not in ('Rejected','Cancelled','Refunded')
  and b.starts<s+duration and b.starts+make_interval(mins=>coalesce(v.minutes,60))>s)
 then raise exception 'Choose a free time within provider availability';end if;
end$$;

alter function public.ll120_action(text,jsonb) rename to action_122;
alter function public.action_122(text,jsonb) set schema ll120;
revoke all on function ll120.action_122(text,jsonb) from public,anon,authenticated;
create function public.ll120_action(op text,d jsonb default '{}') returns jsonb
language plpgsql security definer set search_path=ll120,pg_catalog as $$
declare actor uuid:=principal(); role_now text:=who(); target uuid:=nullif(d->>'id','')::uuid;
 current_offer service_offers; kind text:=d->>'kind'; service_name text; provider_row providers;
 booking_row bookings; result jsonb; visit visit_terms; previous booking_retries;
 request_key uuid; event_name text; details jsonb; duration int;
begin
 if actor is null or role_now is null then raise exception 'Sign in again' using errcode='42501';end if;
 if op='offer' and role_now='provider' then
  perform pg_advisory_xact_lock(hashtextextended(actor::text,120));
  if exists(select from bookings b where b.provider=actor and b.status in ('Requested','Accepted','Paid','Working','Review')
    and not exists(select from assignments a where a.booking=b.id and a.stage='Provider Released'))
  then raise exception 'Resolve current requests before changing offers';end if;
  select title into strict service_name from services where id=target;
  duration:=coalesce((d->>'minutes')::int,60);
  if duration not in (60,120,240,480) or (service_name in ('Blood Sample Collection','Physiotherapy') and duration<>60)
  then raise exception 'Select an eligible visit duration';end if;
  result:=action_122(op,d);
  insert into service_offers as o(provider,service,fee,experience,minutes)
   select id,service,fee,experience,duration from providers where id=actor
   on conflict(provider,service) do update set fee=excluded.fee,minutes=excluded.minutes,
    experience=excluded.experience,reviewer=case when o.experience=excluded.experience then o.reviewer end,
    reviewed=case when o.experience=excluded.experience then o.reviewed end
   returning * into current_offer;
  if current_offer.reviewer is not null then update providers set verified=true where id=actor;end if;
  return result;
 elsif op='verify' and role_now in ('admin','super') then
  perform pg_advisory_xact_lock(hashtextextended(target::text,120));
  select * into strict provider_row from providers where id=target for update;
  if provider_row.service is distinct from (d->>'service')::uuid or d->>'review' is distinct from 'category_checked'
   then raise exception 'Confirm the current category checklist';end if;
  result:=action_122(op,d);
  update service_offers set reviewer=actor,reviewed=now() where provider=target and service=provider_row.service;
  insert into audit_logs(actor,op,target) values(actor,'simulation_category_review',target);
  return result;
 elsif op='book' and role_now='client' then
  request_key:=(d->>'requestId')::uuid;
  if request_key is not null then
   perform pg_advisory_xact_lock(hashtextextended(request_key::text,130));
   details:=jsonb_build_object('provider',target,'pickup',d->>'pickup','destination',d->>'destination',
      'starts',d->>'starts','kind',kind,'amount',d->>'amount','minutes',d->>'minutes','service',d->>'service');
   select * into previous from booking_retries where client=actor and request_id=request_key;
   if found then
    if previous.parameters<>details then raise exception 'Request changed. Review the booking';end if;
    return jsonb_build_object('id',previous.booking);
   end if;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(target::text,120));
  select * into strict provider_row from providers where id=target for update;
  select * into strict current_offer from service_offers where provider=target and service=provider_row.service;
  select title into strict service_name from services where id=provider_row.service;
  duration:=current_offer.minutes;
  -- Existing one-hour clients retain their original booking contract.
  if not d ? 'service' and not d ? 'kind' and not d ? 'minutes' and duration=60 and service_name<>'Blood Sample Collection' then
   kind:=case service_name when 'Physiotherapy' then 'Consultation' when 'Driver with Taxi' then 'One-way' else 'Hourly' end;
  elsif (d->>'service')::uuid is distinct from provider_row.service or (d->>'minutes')::int is distinct from duration
   then raise exception 'Review the updated service and duration';end if;
  if kind is null or not (case service_name
   when 'Day Carer' then kind=case when duration=480 then 'Daily care' else 'Hourly' end
   when 'Physiotherapy' then kind in ('Consultation','Follow-up')
   when 'Driver with Taxi' then kind in ('One-way','Round trip')
   when 'Driver Only' then kind in ('Hourly','Journey') or (kind='Daily hire' and duration=480)
   when 'Blood Sample Collection' then kind='Collection' and current_offer.reviewer is not null
   else false end)
   then raise exception 'Review the visit type and provider approval';end if;
  result:=action_122(op,d);
  target:=(result->>'id')::uuid;
  insert into visit_terms values(target,kind,duration,case when kind='Collection' then 'Benipal Laboratory' end,
    case when kind='Collection' then gen_random_uuid() end);
  if request_key is not null then insert into booking_retries values(actor,request_key,target,details);end if;
  return result;
 elsif op in ('collect_sample','handover_sample','finish','accept') and role_now='provider' then
  perform pg_advisory_xact_lock(hashtextextended(actor::text,120));
  select * into strict booking_row from bookings where id=target and provider=actor for update;
  select * into visit from visit_terms where booking=target;
  if op='accept' and not exists(select from providers where id=actor and verified and service=booking_row.service)
   then raise exception 'Check assigned category approval';end if;
  if op in ('collect_sample','handover_sample') then
   if visit.sample is null or booking_row.status<>'Working' or not exists(
      select from assignments where booking=target and stage='Working' and provider=actor)
     then raise exception 'Active collection assignment required';end if;
   if op='handover_sample' and not exists(select from custody_events where sample=visit.sample and stage='Collected')
    then raise exception 'Record collection first';end if;
   event_name:=case when op='collect_sample' then 'Collected' else 'Handed over' end;
   insert into custody_events(sample,stage,actor) values(visit.sample,event_name,actor) on conflict do nothing;
   if found then
    insert into audit_logs(actor,op,target) values(actor,op,target);
    insert into public.ll120_notifications(recipient,event)
     select id,op from user_roles where id=booking_row.client or partner is not null;
   end if;
   return '{}'::jsonb;
  end if;
  if op='finish' and visit.sample is not null and not exists(select from custody_events where sample=visit.sample and stage='Handed over')
   then raise exception 'Record laboratory handover first';end if;
 end if;
 result:=action_122(op,d);
 if op='shift' and role_now='provider' and d->>'value'='consent' and d->>'shareAssignedClient'='yes' then
  update tracking_consents c set share_assigned_client=true from provider_shifts h
   where c.shift=h.id and h.provider=actor and h.ended is null and c.revoked is null;
 end if;
 if op in ('finish','cancel','reschedule','release_exception','release_help') then
  -- End sharing independently of payment, release or a continuing non-GPS shift.
  update tracking_sessions t set stopped=now() from provider_shifts h,bookings b
   where b.id=target and h.provider=b.provider and h.ended is null and t.shift=h.id and t.stopped is null
   and exists(select from assignment_events e where e.booking=b.id and e.event in ('Working','Accepted','En Route','Arrived'))
   and not exists(select from assignments a where a.provider=b.provider and a.booking<>b.id and a.stage in ('Accepted','En Route','Arrived','Working'));
 end if;
 return result;
end$$;
revoke all on function public.ll120_action(text,jsonb) from public,anon;
grant execute on function public.ll120_action(text,jsonb) to authenticated;

alter function public.ll120_read() rename to read_122;
alter function public.read_122() set schema ll120;
revoke all on function ll120.read_122() from public,anon,authenticated;
create function public.ll120_read() returns jsonb language plpgsql stable security definer set search_path=ll120,pg_catalog as $$
declare base jsonb:=read_122(); viewer uuid:=principal(); role_now text:=who();
begin
 if viewer is null or role_now is null then raise exception 'Sign in again';end if;
 return base||jsonb_build_object(
  'pilot13',true,
  'providers',array(select item||jsonb_build_object('minutes',o.minutes,'dispatchReady',dispatch_ready(o.provider)) from jsonb_array_elements(base->'providers') item
   join service_offers o on o.provider=(item->>'id')::uuid and o.service=(item->>'service')::uuid),
  'savedOffers',array(select to_jsonb(o)-'reviewer' from service_offers o where o.provider=viewer and role_now='provider'),
  'bookings',array(select item||jsonb_build_object('minutes',coalesce(t.minutes,60),'kind',t.kind,'laboratory',t.laboratory,
   'sample',t.sample,'custody',array(select jsonb_build_object('stage',c.stage,'recorded',c.recorded)
     from custody_events c where c.sample=t.sample order by c.recorded)) from jsonb_array_elements(base->'bookings') with ordinality as rows(item,n)
     left join visit_terms t on t.booking=(item->>'id')::uuid order by n),
  'locations',array(select jsonb_build_object('provider',h.provider,'lat',l.lat,'lon',l.lon,'accuracy',l.accuracy,
    'recorded',l.recorded,'stale',l.recorded<now()-interval '5 minutes','booking',a.booking)
    from provider_locations l join provider_shifts h on h.id=l.shift join tracking_sessions t using(shift)
    join tracking_consents c using(shift)
    left join assignments a on a.provider=h.provider and a.stage in ('Accepted','En Route','Arrived','Working')
    left join bookings b on b.id=a.booking
    where h.ended is null and c.revoked is null and t.stopped is null and h.started>now()-interval '12 hours'
     and (role_now in ('admin','super') or (role_now='client' and c.share_assigned_client and b.client=viewer and l.recorded>=
       (select max(e.at) from assignment_events e where e.booking=b.id and e.event='Accepted'))))
 );
end$$;
revoke all on function public.ll120_read() from public,anon;
grant execute on function public.ll120_read() to authenticated;
notify pgrst,'reload schema';
