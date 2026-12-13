begin;
-- The booking row is already locked by ll_action. A pending refund must settle
-- before starting work, otherwise a stale refund could prevent the payout.
create function ll.prevent_refund_race() returns trigger language plpgsql set search_path=ll,pg_catalog as $$
begin
 if old.status='Paid' and new.status='Working' and exists (
 select from payout_requests r where r.booking=old.id and r.kind='Refund'
 ) then raise exception 'Refund awaiting joint approval';end if;
 return new;
end$$;
create trigger refund_guard before update of status on ll.bookings
for each row execute function ll.prevent_refund_race();
commit;
