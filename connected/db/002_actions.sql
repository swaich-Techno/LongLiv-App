begin;
create function ll.slot(c uuid,p uuid,s timestamptz,ignore_id uuid) returns void language plpgsql set search_path=ll,pg_catalog as $$
begin
-- Serialize all checks for the same participants, including reschedules.
perform pg_advisory_xact_lock(hashtextextended(c::text,1));
perform pg_advisory_xact_lock(hashtextextended(p::text,2));
if s<=now() or not exists(select from availability where provider=p and starts<=s and ends>=s+interval '1 hour')
or exists(select from bookings where id is distinct from ignore_id and (client=c or provider=p)
and status not in ('Rejected','Cancelled','Refunded') and starts<s+interval '1 hour' and starts>s-interval '1 hour')
then raise exception 'Choose a free future hour inside availability'; end if;
end$$;
create function ll.close_shift(u uuid) returns void language plpgsql set search_path=ll,pg_catalog as $$
declare sid uuid;begin
update provider_shifts set ended=now() where provider=u and ended is null returning id into sid;
update tracking_consents set revoked=now() where shift=sid;
update tracking_sessions set stopped=now() where shift=sid;
delete from provider_locations where shift=sid;
update providers set state='Offline' where id=u;
end$$;
create function public.ll_action(op text,d jsonb default '{}') returns jsonb language plpgsql security definer set search_path=ll,pg_catalog as $$
declare
 u uuid:=auth.uid(); r text:=who(); m boolean:=r in ('admin','super'); x uuid:=(d->>'id')::uuid;
 b bookings; p providers; f payout_requests; sid uuid; tid uuid; dest uuid;
 a bigint:=(d->>'amount')::bigint; s timestamptz:=(d->>'starts')::timestamptz;
 v text:=d->>'value'; k text:=d->>'kind'; next_state text; result jsonb:='{}';
begin
if r is null then raise exception 'Sign in, verify email and check access'; end if;
if op='profile' then
 update profiles set name=trim(v) where id=u;
 if d->>'phone'<>'' then insert into private_contacts values(u,d->>'phone') on conflict(id) do update set phone=excluded.phone;end if;
elsif op='offer' and r='provider' then
 insert into providers as t(id,service,fee,experience,radius,daily) values(u,x,a,(d->>'years')::int,(d->>'radius')::int,(d->>'daily')::boolean)
 on conflict(id) do update set service=x,fee=a,experience=excluded.experience,radius=excluded.radius,daily=excluded.daily,
 verified=t.verified and t.service=x and t.experience=excluded.experience
 where t.state='Offline';
 if not found then raise exception 'End the shift before editing';end if;
elsif op='agree' and r='provider' then
 insert into agreement_acceptances(provider,version,hash) select u,version,hash from provider_agreements where hash=v;
 if not found then raise exception 'Check the agreement version';end if;
elsif op='verify' and m then
 if (d->'checks') is distinct from '[true,true,true,true,true,true]'::jsonb or not exists(select from agreement_acceptances where provider=x and version='1.0') then raise exception 'Complete checks and agreement first'; end if;
 update providers set verified=true where id=x;
 insert into provider_verifications(provider,verifier,checklist) values(x,u,d->'checks');dest:=x;
elsif op='hours' and r='provider' then
 insert into availability(provider,starts,ends) values(u,s,(d->>'ends')::timestamptz);
elsif op='shift' and r='provider' then
 update providers set state='Available' where id=u and verified;
 if not found then raise exception 'Verification required';end if;
 insert into provider_shifts(provider) values(u) returning id into sid;
 if v='consent' then
 insert into tracking_consents(shift) values(sid);insert into tracking_sessions(shift) values(sid);end if;
elsif op='offline' and r='provider' then perform close_shift(u);
elsif op='state' and r='provider' and v in ('Available','Assigned','Travelling','Arrived','On break') then
 update providers set state=v where id=u and state not in ('Working','Offline');
 if not found then raise exception 'Check current shift';end if;
elsif op='location' and r='provider' then
 select h.id into strict sid from provider_shifts h join tracking_sessions t on t.shift=h.id join tracking_consents c using(shift)
 where h.provider=u and h.ended is null and c.revoked is null and t.stopped is null and h.id=x and h.started>now()-interval '12 hours' for update;
 insert into provider_locations as l values(sid,(d->>'lat')::float8,(d->>'lon')::float8,(d->>'accuracy')::float8,now())
 on conflict(shift) do update set lat=excluded.lat,lon=excluded.lon,accuracy=excluded.accuracy,recorded=now();
elsif op='book' and r='client' and (select bookings_open from settings) then
 select * into strict p from providers where id=x and verified and state='Available' and exists(select from profiles where id=x and active) for update;
 if a is distinct from p.fee or d->>'confirm' is distinct from 'yes' then raise exception 'Confirm current price first';end if;
 perform slot(u,x,s,null);
 insert into bookings(client,provider,service,starts,fee) values(u,x,p.service,s,p.fee) returning * into b;
 insert into conversations(booking) values(b.id);dest:=x;result:=jsonb_build_object('id',b.id);
elsif op in ('accept','reject','pay','start','finish','confirm','cancel','reschedule','rate','complain','message') then
 select * into strict b from bookings where id=x and u in (provider,client) for update;
 dest:=case when u=b.client then b.provider else b.client end;
 if op='message' then insert into messages(thread,sender,body) select id,u,v from conversations where booking=x;
 elsif op='complain' then insert into complaints(booking,author,body) values(x,u,v);dest:=null;
 elsif op='rate' and b.client=u and b.status in ('Confirmed','Released') then insert into ratings values(x,v::int);
 elsif op='reschedule' and b.client=u and b.status in ('Requested','Accepted') then
 perform slot(u,b.provider,s,b.id);update bookings set starts=s where id=x;next_state:='Requested';
 elsif op='cancel' and b.status in ('Requested','Accepted') then next_state:='Cancelled';
 elsif op in ('accept','reject') and b.provider=u and b.status='Requested' then
 next_state:=case when op='accept' then 'Accepted' else 'Rejected' end;
 if op='accept' then update providers set state='Assigned' where id=u and state<>'Offline';end if;
 elsif op='pay' and b.client=u and b.status='Accepted' then
 insert into payment_orders(booking,total) values(x,b.total);
 insert into payments(booking,amount) values(x,b.total);
 insert into financial_journals(ref,debit,credit,amount) values(x,'Simulation cash','Service escrow',b.total);
 insert into reconciliation_records(ref,expected,actual) select x,b.total,amount from payments where booking=x;
 next_state:='Paid';
 elsif op='start' and b.provider=u and b.status='Paid' then
 update providers set state='Working' where id=u and verified and state not in ('Offline','Working');
 if not found then raise exception 'Start an eligible shift';end if;next_state:='Working';
 elsif op='finish' and b.provider=u and b.status='Working' then
 update providers set state='Available' where id=u and state<>'Offline';next_state:='Review';
 elsif op='confirm' and b.client=u and b.status='Review' then
 insert into commission_ledger(booking,gross,harkirat,gurpreet) values(x,b.charge,b.charge/2,b.charge/2);
 insert into financial_journals(ref,debit,credit,amount) values(x,'Service escrow','Provider payable',b.fee),(x,'Service escrow','Company revenue',b.charge);
 next_state:='Confirmed';
 else raise exception 'Unauthorised transition';end if;
elsif op='support' and (not m or x is not null) then
 dest:=case when m then x else u end;
 insert into conversations(owner) values(dest) on conflict(owner) do update set owner=excluded.owner returning id into tid;
 insert into messages(thread,sender,body) values(tid,u,v);
elsif op='resolve' and m then update complaints set resolved=true where id=x returning author into dest;
elsif op='disclose' and m and v in ('Emergency safety','Support escalation') then
 select jsonb_build_object('phone',phone) into strict result from private_contacts where id=x;
elsif op='request' and m then
 if k in ('Payout','Refund') then
 select * into strict b from bookings where id=x for update;
 if k='Payout' and b.status='Confirmed' then a:=b.fee;
 elsif k='Refund' and b.status='Paid' then a:=b.total;
 else raise exception 'Ineligible payment'; end if;
 else x:=null;end if;
 insert into payout_requests(kind,booking,amount,memo,maker) values(k,x,a,v,u) returning id into tid;
 result:=jsonb_build_object('id',tid);
elsif op='approve' and m then
 select * into strict f from payout_requests where id=x for update;
 if f.maker=u then raise exception 'Self approval forbidden';end if;
 insert into financial_approvals(request,checker) values(x,u);
 if f.booking is not null then
 select * into strict b from bookings where id=f.booking for update;
 if f.kind='Payout' and b.status='Confirmed' then
 insert into payouts(request,booking,amount) values(x,b.id,b.fee);
 next_state:='Released';
 elsif f.kind='Refund' and b.status='Paid' then next_state:='Refunded';
 else raise exception 'Stale financial request';end if;end if;
 if f.kind='Expense' then insert into expenses values(x,f.amount);end if;
 if f.kind='Adjustment' then insert into financial_adjustments values(x,f.amount);end if;
 if f.kind<>'Beneficiary' then
 insert into financial_journals(ref,debit,credit,amount) values(x,case f.kind when 'Payout' then 'Provider payable' when 'Refund' then 'Service escrow' else f.kind end,'Simulation cash',f.amount);
 insert into reconciliation_records(ref,expected,actual) select x,f.amount,amount from financial_journals where ref=x;
 end if;
elsif op='lab' and r='super' then
 insert into lab_pickups(sample,fee) values(v,a) returning id into tid;
 insert into lab_commissions(pickup,amount) values(tid,a/5);
elsif op='suspend' and r='super' then
 update profiles set active=not active where id=x and exists(select from user_roles where id=x and partner is null);
 if not found then raise exception 'Protected partner identity';end if;perform close_shift(x);
elsif op='toggle' and r='super' then update settings set bookings_open=not bookings_open;
elsif op='skill' and r='super' and length(v) between 1 and 80 then
 update settings set disabled_skills=case when v=any(disabled_skills) then array_remove(disabled_skills,v) else array_append(disabled_skills,v) end;
else raise exception 'Access denied';end if;
if next_state is not null then update bookings set status=next_state where id=b.id returning * into b;end if;
if op='book' or next_state is not null then
 insert into booking_events(booking,actor,status,starts) values(b.id,u,b.status,b.starts);
end if;
if op<>'location' then
 insert into audit_logs(actor,op,target,reason) values(u,op,x,case when op='disclose' then v end);
end if;
insert into public.ll_notifications(recipient,event)
select id,op from user_roles where (id in (u,dest) or (partner is not null and (op<>'lab' or role='super')) or (next_state is not null and id in (b.client,b.provider))
or (role='client' and op in ('shift','offline','state','hours','verify'))) and (op<>'location' or partner is not null);
return result;
end$$;
revoke all on function public.ll_action from public,anon;
grant execute on function public.ll_action to authenticated;
commit;
