create function balances(asof date) returns jsonb language sql stable set search_path=ll11,pg_catalog as $$
with movements as (
select c.*,b.fee,coalesce(l.gross,0) earned,p.amount paid,
 case when a.checker is not null then c.amount else 0 end refunded,
 case when f.id is not null and a.checker is null then c.amount else 0 end due_refund
 from collections c join bookings b on b.id=c.booking
 left join payouts p on p.booking=b.id and ist(p.created)<=asof
 left join commission_ledger l on l.booking=b.id and ist(l.created)<=asof
 left join payout_requests f on f.booking=b.id and f.kind='Refund' and ist(f.created)<=asof
 left join financial_approvals a on a.request=f.id and ist(a.created)<=asof
 where c.day<=asof
),totals as (
select p.seat,p.partner,
 coalesce(sum(amount) filter(where mode='Simulation'),0) simulated,
 coalesce(sum(amount) filter(where mode='Manual'),0) verified,
 coalesce(sum(amount) filter(where day=asof),0) today,
 coalesce(sum(amount) filter(where day>=date_trunc('week',asof::timestamp)::date),0) as "week",
 coalesce(sum(amount) filter(where day>=date_trunc('week',asof::timestamp)::date-7 and day<date_trunc('week',asof::timestamp)::date),0) last_week,
 coalesce(sum(amount) filter(where day>=date_trunc('month',asof::timestamp)::date),0) as "month",
 coalesce(sum(fee) filter(where refunded=0 and paid is null),0) liabilities,
 coalesce(sum(paid),0) payouts,coalesce(sum(due_refund),0) refund_due,coalesce(sum(refunded),0) refunds,
 coalesce(sum(earned),0) gross,
 coalesce((select sum(case when s.sender=p.seat then -s.amount else s.amount end)
   from settlements s join settlement_approvals a on a.request=s.id where ist(a.created)<=asof),0) transfers,
 coalesce((select sum(f.amount) from payout_requests f join financial_approvals a on a.request=f.id
   join user_roles r on f.maker=r.id where r.partner=p.partner and f.kind='Expense' and ist(a.created)<=asof),0) expenses,
 (select count(*) from checkout_orders o join payment_refs r on r.order_id=o.id
 where o.seat=p.seat and ist(r.submitted)<=asof and not exists(select from verification_events e where e.order_id=o.id and e.stage='Verified' and ist(e.created)<=asof)) unreconciled
 from collection_profiles p left join movements m using(seat) group by p.seat,p.partner
), summary as (
 select *,(sum(gross) over()/2)::bigint allocation,
 (gross-expenses+transfers)-trunc(sum(gross-expenses) over()/2)-case when seat=1 then mod(sum(gross-expenses) over(),2) else 0 end net
 from totals)
select jsonb_agg(to_jsonb(s) order by seat) from summary s $$;

create function public.ll11_action(op text,d jsonb default '{}') returns jsonb language plpgsql security definer set search_path=ll11,pg_catalog as $$
declare u uuid:=auth.uid(); role_now text:=who(); seat_no int:=myseat(); day_now date:=ist(); x uuid:=(d->>'id')::uuid;
 v rotation_versions; ord checkout_orders; b bookings; st settlements; parent bigint; step text:=d->>'stage'; observed bigint:=(d->>'amount')::bigint;
 outdata jsonb:='{}'; recipient uuid; receiver int;
begin
 if role_now is null then raise exception 'Session not approved';end if;
 if op in ('configure','decide','settle','sign_settlement','close','review_payment') and seat_no is null then raise exception 'Partner access only';end if;
 if op in ('configure','decide','settle','sign_settlement','close','approve','pay','review_payment','order','reference') then
  perform pg_advisory_xact_lock(128511);
 end if;
 v:=config_at(day_now);
 if op='configure' then
  if exists(select from rotation_versions q left join rotation_approvals a using(version) where a.version is null) then raise exception 'Review the pending version first';end if;
  select max(version) into parent from rotation_approvals where approved;
  if (d->>'start')::date<day_now then raise exception 'Choose today or a future IST date';end if;
  if coalesce((d->>'pilot')::boolean,false) and not pilot_permitted() then raise exception 'Real payments are disabled for this deployment';end if;
  insert into rotation_versions(prior,holder1,holder2,upi1,upi2,start_day,first_seat,override_day,override_seat,pilot,ownership_checked,reviewed,maker)
   values(parent,trim(d->>'holder1'),trim(d->>'holder2'),nullif(lower(trim(d->>'upi1')),''),nullif(lower(trim(d->>'upi2')),''),
    (d->>'start')::date,(d->>'first')::int,nullif(d->>'override_day','')::date,nullif(d->>'override_seat','')::int,
    coalesce((d->>'pilot')::boolean,false),coalesce((d->>'ownership')::boolean,false),coalesce((d->>'reviewed')::boolean,false),u)
    returning version into parent;
  outdata:=jsonb_build_object('version',parent);
 elsif op='decide' then
  select * into strict v from rotation_versions where version=(d->>'version')::bigint for update;
  if v.maker=u then raise exception 'Other partner approval required';end if;
  if (d->>'approve')::boolean and (v.start_day<day_now or (v.pilot and (not pilot_permitted() or d->>'pilot_review' is distinct from 'confirmed'))) then raise exception 'Expired or disabled proposal'; end if;
  insert into rotation_approvals(version,checker,approved) values(v.version,u,(d->>'approve')::boolean);
 elsif op in ('order','pay','cancel','reschedule') then
  select * into strict b from bookings where id=x and u in(client,provider) for update;
  select * into ord from checkout_orders where booking=x order by created desc limit 1;
  if ord.id is not null and (ord.expires>now() or exists(select from payment_refs where order_id=ord.id)) then raise exception 'Frozen payment order. Wait for expiry or reconciliation.'; end if;
  if op='order' then
   if b.client<>u or b.status<>'Accepted' or not pilot_permitted() or v.pilot is not true then raise exception 'UPI payment collection is not yet activated.';end if;
   receiver:=seat_at(day_now);
   insert into checkout_orders(booking,version,seat,holder,destination,amount)
    values(x,v.version,receiver,case receiver when 1 then v.holder1 else v.holder2 end,case receiver when 1 then v.upi1 else v.upi2 end,b.total);
  else
   if op='pay' and pilot_permitted() and v.pilot is true then raise exception 'Use manual review'; end if;
   outdata:=base_action(op,d);
   if op='pay' then
    insert into collections(booking,seat,mode,amount,day) values(x,coalesce(seat_at(day_now),turn(day_now,'2000-01-03',1)),'Simulation',b.total,day_now);
   end if;
   return outdata;
  end if;
 elsif op='reference' then
  select * into strict ord from checkout_orders where id=x for update;
  if ord.expires<=now() or not exists(select from bookings where id=ord.booking and client=u and status='Accepted') then raise exception 'Expired or unavailable';end if;
  insert into payment_refs(order_id,ref) values(x,upper(trim(d->>'ref')));
 elsif op='review_payment' then
  select * into strict ord from checkout_orders where id=x for update;
  select * into strict b from bookings where id=ord.booking and status='Accepted' for update;
  if exists(select from verification_events where order_id=x and stage<>'Matched') then raise exception 'Already reviewed';end if;
  if step='Verified' then
   if seat_no=ord.seat or not exists(select from verification_events where order_id=x and stage='Matched' and actor<>u) then raise exception 'Independent bank check required';end if;
  elsif step='Matched' and seat_no<>ord.seat then raise exception 'Collector must reconcile first';end if;
  if step in ('Matched','Verified') and (not pilot_permitted() or observed is distinct from ord.amount) then raise exception 'Check amount and pilot eligibility';end if;
  insert into verification_events(order_id,stage,actor,evidence,observed) values(x,step,u,trim(d->>'evidence'),observed);
  if step='Verified' then
   insert into payment_orders(booking,total,mode) values(b.id,b.total,'Manual');
   insert into payments(booking,amount) values(b.id,b.total);
   insert into collections values(b.id,ord.seat,'Manual',b.total,day_now,x,now());
   insert into financial_journals(ref,debit,credit,amount) values(b.id,'Partner collections','Service liability',b.total);
   insert into reconciliation_records(ref,expected,actual) values(b.id,b.total,observed);
   update bookings set status='Paid' where id=b.id;
   insert into booking_events(booking,actor,status,starts) values(b.id,u,'Paid',b.starts);
  end if;
  recipient:=b.client;
 elsif op='settle' then
  if exists(select from settlements s where not exists(select from settlement_approvals a where a.request=s.id)) then raise exception 'Settlement already pending';end if;
  receiver:=(d->>'sender')::int;
  if observed> (balances(day_now)->(receiver-1)->>'net')::bigint then raise exception 'Above outstanding balance';end if;
  insert into settlements(sender,amount,ref,maker) values(receiver,observed,upper(trim(d->>'ref')),u) returning id into x;
  outdata:=jsonb_build_object('id',x);
 elsif op='sign_settlement' then
  select * into strict st from settlements where id=x for update;
  if st.maker=u or st.amount>(balances(day_now)->(st.sender-1)->>'net')::bigint then raise exception 'Other partner and current balance required';end if;
  insert into settlement_approvals(request,checker) values(x,u);
  insert into financial_journals(ref,debit,credit,amount) values(x,'Simulation partner '||(3-st.sender),'Simulation partner '||st.sender,st.amount);
 elsif op='close' then
  insert into closings(day,report,actor) values(day_now-1,balances(day_now-1),u);
 elsif op='payout_signal' and role_now='provider' then
  if not exists(select from bookings where id=x and provider=u and status='Confirmed') then raise exception 'Confirm service first';end if;
  insert into payout_signals(booking,provider) values(x,u);
 else
  if op='approve' and exists(select from payout_requests f join collections c on f.booking=c.booking where f.id=x and c.mode='Manual') then raise exception 'External settlement evidence required. Pilot locked.';end if;
  return base_action(op,d);
 end if;
 insert into audit_logs(actor,op,target) values(u,op,x);
 insert into public.ll11_notifications(recipient,event) select id,op from user_roles where partner is not null or id in (u,recipient);
 return outdata;
end$$;
revoke all on function public.ll11_action from public,anon;
grant execute on function public.ll11_action to authenticated;
