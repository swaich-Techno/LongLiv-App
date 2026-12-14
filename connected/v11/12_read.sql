create function public.ll11_read() returns jsonb language plpgsql stable security definer set search_path=ll11,pg_catalog as $$
declare data jsonb:=base_read(); local_day date:=ist(); v rotation_versions:=config_at(local_day); seat_no int:=myseat(); uid uuid:=auth.uid(); pilot boolean:=coalesce(v.pilot,false) and pilot_permitted();
begin
 return data||jsonb_build_object(
 'mode',case when pilot then 'Manual' else 'Simulation' end,'today',local_day,
 'upiReady',pilot,'pilotPermitted',pilot_permitted(),
 'signals',array(select booking from payout_signals where seat_no is not null or provider=uid),
 'orders',array(select jsonb_build_object('id',o.id,'booking',o.booking,'amount',o.amount,'expires',o.expires,'seat',o.seat,
  'status',coalesce(ev.stage,case when r.ref is not null then 'Pending Verification' when o.expires<=now() then 'Expired' else 'Awaiting payment' end),
  'ref',r.ref,'holder',o.holder,'destination',case when b.client=uid and pilot and o.expires>now() and r.ref is null then o.destination else masked(o.destination) end,
  'canPay',b.client=uid and pilot and o.expires>now() and r.ref is null,
  'evidence',case when seat_no is not null then ev.evidence end,'observed',case when seat_no is not null then ev.observed end)
  from checkout_orders o join bookings b on b.id=o.booking left join payment_refs r on r.order_id=o.id
  left join lateral(select * from verification_events e where e.order_id=o.id order by e.created desc limit 1) ev on true
  where seat_no is not null or b.client=uid order by o.created desc))
 ||case when seat_no is null then '{}'::jsonb else jsonb_build_object(
 'seat',seat_no,'rotation',jsonb_build_object('active',seat_at(local_day),'previous',seat_at(local_day-1),'next',seat_at(local_day+1),
 'effective',v.start_day,'first',v.first_seat,'version',v.version,
 'preview',array(select jsonb_build_object('day',local_day+i,'seat',seat_at(local_day+i),'simulation',coalesce(seat_at(local_day+i),turn(local_day+i,'2000-01-03',1))) from generate_series(-7,14) i order by i)),
 'versions',array(select (to_jsonb(q)-'upi1'-'upi2')||jsonb_build_object('upi1',masked(q.upi1),'upi2',masked(q.upi2),
 'approved',a.approved,'checker',a.checker,'decided',a.created) from rotation_versions q left join rotation_approvals a using(version) order by q.version desc),
 'balances',balances(local_day),'previousClose',balances(local_day-1),
 'closings',array(select to_jsonb(c) from closings c order by day desc),
 'settlements',array(select to_jsonb(s)||jsonb_build_object('checker',a.checker,'approved',a.created) from settlements s left join settlement_approvals a on a.request=s.id order by s.created desc),
 'collections',array(select to_jsonb(c) from collections c order by c.created desc)) end;
end$$;
revoke all on function public.ll11_read from public,anon;
grant execute on function public.ll11_read to authenticated;
revoke all on all functions in schema ll11 from public,anon,authenticated;
-- PostgreSQL checks the caller's EXECUTE permission when evaluating the RLS predicate.
grant execute on function ll11.who() to authenticated;
notify pgrst,'reload schema';
