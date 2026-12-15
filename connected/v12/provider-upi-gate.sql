-- Professional approval is separate from payment-route verification.
-- No staging provider is eligible for dispatch or payout without the latter.
set local search_path=ll120,pg_catalog;
create or replace function ll120.dispatch_ready(p uuid) returns boolean language sql stable set search_path=ll120,pg_catalog as $$
 select (destination_current(p)).checker is not null
 and exists(select 1 from providers x join profiles y using(id) join provider_shifts s on s.provider=x.id
   where x.id=p and y.active and x.verified and x.state='Available' and s.ended is null)
 and not exists(select from assignments a where a.provider=p and a.stage not in ('Provider Released','Cancelled'))
 and not exists(select from bookings b where b.provider=p and b.status in ('Accepted','Paid','Working','Review','Confirmed')
  and not exists(select from assignments a where a.booking=b.id and a.stage in ('Provider Released','Cancelled')))
$$;
alter function public.ll120_action(text,jsonb) rename to action_before_upi_gate;
alter function public.action_before_upi_gate(text,jsonb) set schema ll120;
revoke all on function ll120.action_before_upi_gate(text,jsonb) from public,anon,authenticated;

create function public.ll120_action(op text,d jsonb default '{}') returns jsonb
language plpgsql security definer set search_path=ll120,pg_catalog as $$
declare uid uuid:=principal();
begin
 if who()='provider' and (op in ('shift','accept','provider_payout') or (op='state' and d->>'value'='Available')) then
   perform pg_advisory_xact_lock(hashtextextended(uid::text,120));
   if (destination_current(uid)).checker is null then
    raise exception 'Register a UPI destination and complete independent ownership verification first';
   end if;
 end if;
 return action_before_upi_gate(op,d);
end$$;
revoke all on function public.ll120_action(text,jsonb) from public,anon;
grant execute on function public.ll120_action(text,jsonb) to authenticated;
notify pgrst,'reload schema';
