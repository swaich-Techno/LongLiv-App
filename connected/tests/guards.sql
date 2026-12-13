-- Read the staged synthetic demonstration. All changes intentionally roll back.
begin;
do $$
declare rec ll.bookings;
begin
if exists(select from pg_class c join pg_namespace n on n.oid=c.relnamespace where (n.nspname='ll' or n.nspname='public' and c.relname='ll_notifications') and c.relkind='r' and not c.relrowsecurity) then raise exception 'RLS disabled';end if;
if has_schema_privilege('authenticated','ll','usage') or has_function_privilege('anon','public.ll_read()','execute') or has_function_privilege('authenticated','public.ll_limit(text[])','execute') then raise exception 'unexpected public grant';end if;
select * into strict rec from ll.bookings where status='Released' order by created desc limit 1;
begin
update ll.bookings set fee=10 where id=rec.id;
raise exception 'quote changed';
exception when raise_exception then if sqlerrm<>'Locked quote' then raise; end if;end;
begin
update ll.payout_requests set amount=1 where booking=rec.id;
raise exception 'amount mutable';
exception when raise_exception then if sqlerrm<>'Append a correction through joint approval' then raise;end if;end;
if (select array_agg(status order by created) from ll.booking_events where booking=rec.id) is distinct from array['Requested','Accepted','Paid','Working','Review','Confirmed','Released'] then raise exception 'bad history'; end if;
if exists(select from ll.financial_approvals a join ll.payout_requests f on f.id=a.request where a.checker=f.maker) then raise exception 'self approved';end if;
if (select sum(amount) from ll.financial_journals where credit='Service escrow')<>(select sum(amount) from ll.financial_journals where debit='Service escrow') then raise exception 'unreconciled demonstration';end if;
end$$;
rollback;
