begin;
-- An operator may pre-authorise only the two named partner seats. No privilege
-- is derived from editable signup metadata or an unverified email address.
create table ll.invitations (
 id uuid primary key default gen_random_uuid(),
 auth_id uuid unique not null references auth.users,
 partner text unique not null check(partner in ('Harkirat Singh','Gurpreet Singh Benipal')),
 issued timestamptz not null default now(), claimed timestamptz
);
alter table ll.invitations enable row level security;
revoke all on ll.invitations from public,anon,authenticated;
create function public.ll_claim_invitation() returns boolean language plpgsql security definer set search_path=ll,pg_catalog as $$
declare seat text;
begin
 if who() is distinct from 'client' then return false;end if;
 update invitations set claimed=now() where auth_id=auth.uid() and claimed is null and issued>now()-interval '24 hours' returning partner into seat;
 if seat is null then return false;end if;
 update user_roles set partner=seat,role=case seat when 'Harkirat Singh' then 'super' else 'admin' end where id=auth.uid();
 insert into audit_logs(actor,op) values(auth.uid(),'claim partner invitation');
 return true;
end$$;
revoke all on function public.ll_claim_invitation from public,anon;
grant execute on function public.ll_claim_invitation to authenticated;
-- Extra ledger guard even for future maintenance clients with table rights.
create function ll.immutable() returns trigger language plpgsql as $$
begin raise exception 'Append a correction through joint approval';end$$;
do $$declare t text;
begin
foreach t in array array['payments','payment_orders','payout_requests','financial_approvals','payouts','commission_ledger','financial_journals','financial_adjustments','expenses','reconciliation_records','booking_events','agreement_acceptances','lab_pickups','lab_commissions','audit_logs'] loop
execute format('create trigger immutable before update or delete on ll.%I for each row execute function ll.immutable()',t);
end loop;
end$$;
alter table ll.profiles add constraint name_without_contact check(name !~ '[੦-੯०-९٠-٩０-９]');
-- Both participants may hold several future bookings, but only one live service.
create unique index only_one_working on ll.bookings(provider) where status='Working';
-- Protect price snapshots even from an accidental future update RPC.
create function ll.fixed_quote() returns trigger language plpgsql as $$
begin
if (new.fee,new.service,new.client,new.provider) is distinct from (old.fee,old.service,old.client,old.provider) then raise exception 'Locked quote';end if;
return new;
end$$;
create trigger fixed_quote before update on ll.bookings for each row execute function ll.fixed_quote();
-- No history is kept after shift closure. Use a scheduled fallback for orphaned sessions.
do $$begin
if exists(select from pg_extension where extname='pg_cron') then
 perform cron.schedule('longliv-staging-expire','*/15 * * * *','select public.ll_expire()');
end if;
end$$;
notify pgrst,'reload schema';
commit;
