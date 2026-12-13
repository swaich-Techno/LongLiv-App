begin;
create function public.ll_read() returns jsonb language plpgsql stable security definer set search_path=ll,pg_catalog as $$
declare u uuid:=auth.uid();r text:=who();m boolean:=r in ('admin','super');data jsonb;
begin
if r is null then raise exception 'Verify your email, session and access';end if;
with mine as (select * from bookings where m or u in (provider,client)),
visible as (select p.*,a.name,a.code,a.active,s.title,exists(select from agreement_acceptances where provider=p.id and version='1.0') as agreed,
h.id as shift,t.shift is not null as tracking from providers p join profiles a using(id) join services s on s.id=p.service
left join provider_shifts h on h.provider=p.id and h.ended is null left join tracking_sessions t on t.shift=h.id and t.stopped is null
where m or p.id=u or (r='client' and a.active and p.verified))
select jsonb_build_object(
'me',(select to_jsonb(p)||jsonb_build_object('role',r) from profiles p where p.id=u),
'services',(select jsonb_agg(s order by title) from services s),
'agreements',(select jsonb_agg(a) from provider_agreements a),
'config',(select to_jsonb(c) from settings c),
'providers',array(select case when r='client' then to_jsonb(p)-array['shift','tracking','daily','agreed','active'] else to_jsonb(p) end from visible p),
'hours',array(select to_jsonb(a) from availability a join visible p on a.provider=p.id where a.ends>now() order by a.starts),
'bookings',array(select to_jsonb(b)||jsonb_build_object('title',s.title,'client_code',c.code,'provider_code',p.code,'stars',rt.stars) from mine b join profiles c on c.id=b.client join profiles p on p.id=b.provider join services s on s.id=b.service left join ratings rt on rt.booking=b.id order by b.created desc),
'events',array(select to_jsonb(e)-'actor' from booking_events e join mine b on e.booking=b.id order by e.created),
'messages',array(select jsonb_build_object('booking',c.booking,'owner',c.owner,'body',a.body,'mine',a.sender=u,'created',a.created) from messages a join conversations c on a.thread=c.id where (c.owner is not null and (m or c.owner=u)) or (not m and c.booking in (select id from mine)) order by a.created),
'complaints',array(select to_jsonb(c) from complaints c where m or author=u),
'alerts',array(select to_jsonb(n) from public.ll_notifications n where recipient=u order by created desc limit 30),
'payouts',array(select to_jsonb(p) from payouts p join mine b on b.id=p.booking where m or b.provider=u),
'people',array(select to_jsonb(p)||jsonb_build_object('role',a.role,'masked','•••• '||right(c.phone,2)) from profiles p join user_roles a using(id) left join private_contacts c using(id) where m),
'locations',array(select to_jsonb(l)||jsonb_build_object('provider',h.provider,'stale',l.recorded<now()-interval '5 min') from provider_locations l join provider_shifts h on l.shift=h.id where m and h.ended is null and l.recorded>now()-interval '7 days'),
'requests',array(select to_jsonb(f)||jsonb_build_object('checker',a.checker,'approved',a.created) from payout_requests f left join financial_approvals a on a.request=f.id where m order by f.created desc),
'ledger',array(select to_jsonb(l) from commission_ledger l where m),
'journal',array(select to_jsonb(j) from financial_journals j where m order by created desc),
'reconciliation',array(select to_jsonb(z) from reconciliation_records z where m),
'lab',array(select to_jsonb(l)||to_jsonb(c) from lab_pickups l join lab_commissions c on c.pickup=l.id where r='super'),
'audit',array(select to_jsonb(a) from audit_logs a where r='super' order by created desc limit 100)
) into data;
return data;end$$;
revoke all on function public.ll_read from public,anon;
grant execute on function public.ll_read to authenticated;
create function public.ll_expire() returns void language plpgsql security definer set search_path=ll,pg_catalog as $$
declare uid uuid;
begin
for uid in select provider from provider_shifts where ended is null and started<now()-interval '12 hours' loop perform close_shift(uid);end loop;
delete from provider_locations where recorded<now()-interval '7 days';
delete from login_rate_limits where started<now()-interval '1 day';
end$$;
revoke all on function public.ll_expire from public,anon,authenticated;
grant execute on function public.ll_expire to service_role;
notify pgrst,'reload schema';
commit;
