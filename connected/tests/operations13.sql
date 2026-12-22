-- Disposable test database only. Synthetic bookings and positions are rolled back.
begin;
set local search_path=ll120,pg_catalog;
create function pg_temp.as_user(k integer) returns void language sql as $$
 select set_config('request.jwt.claims',current_setting('pilot.fixture'||k),true)::text;
$$;
create function pg_temp.deny(op text, args jsonb, message text) returns void language plpgsql as $$
begin
 begin
  perform public.ll120_action(op,args);
 exception when others then
  if sqlerrm like '%'||message||'%' then return;end if;
  raise;
 end;
 raise exception 'Expected denial for %',op;
end$$;
do $$
declare
 identities uuid[]:=array[gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid()];
 roles text[]:=array['client','provider','admin','super','client'];
 sid uuid; n integer; service_id uuid; one uuid; two uuid; place uuid; request_id uuid;
 hold uuid; pos uuid; context jsonb; result jsonb; child uuid;
begin
 for n in 1..5 loop
  insert into auth.users(id,email_confirmed_at,raw_app_meta_data) values(identities[n],now(),jsonb_build_object('prototype_v11',roles[n]));
  insert into profiles(id) values(identities[n]);
  insert into user_roles values(identities[n],roles[n],case n when 3 then 'Gurpreet Singh Benipal' when 4 then 'Harkirat Singh' end);
  sid:=gen_random_uuid();
  insert into auth.sessions(id,user_id,created_at) values(sid,identities[n],now());
  insert into gateway_sessions values(sid,identities[n],now()+interval '1 hour',n in (3,4));
  perform set_config('pilot.fixture'||n,jsonb_build_object('sub',identities[n],'session_id',sid)::text,true);
 end loop;
 if exists(select from pg_tables where schemaname in ('ll120','longliv_v12') and not rowsecurity)
  or has_function_privilege('authenticated','ll120.legacy_action(text,jsonb)','EXECUTE')
  or has_function_privilege('anon','public.ll120_action(text,jsonb)','EXECUTE') then raise exception 'Privilege check failed';end if;
 perform pg_temp.as_user(2);
 select id into strict service_id from services where title='FIXTURE_SERVICE';
 perform public.ll120_action('offer',jsonb_build_object('id',service_id,'amount',100000,'years',2,'radius',10,'daily',false));
 perform public.ll120_action('agree',jsonb_build_object('value',(select hash from provider_agreements where lang='EN')));
 perform pg_temp.as_user(3);
 perform public.ll120_action('verify',jsonb_build_object('id',identities[2],'scope','simulation','review','category_checked','service',service_id));
 -- Independently reviewed reference points are represented only inside this fixture.
 insert into longliv_v12.service_zone_versions(zone_id,version,name,latitude,longitude,radius_metres,status,effective_at,recorded_by,change_reason)
  values('central-punjab',2,'Fixture',30.77,76.12,15000,'approved',now(),identities[3],'Disposable fixture');
 insert into longliv_v12.service_localities select zone_id,2,locality_id,name,reference_latitude,reference_longitude
  from longliv_v12.service_localities where version=1;
 perform pg_temp.as_user(2);
 perform public.ll120_action('hours',jsonb_build_object('starts',now()+interval '1 day','ends',now()+interval '1 day 9 hours'));
 perform pg_temp.deny('shift','{}','Register a UPI destination');
 -- Use a disposable non-routable test value in a rolled-back database only.
 insert into payout_destinations(provider,upi,holder,reviewer,checker,checked)
 values(identities[2],'test-only@invalid','Isolated fixture',identities[3],identities[4],now());
 perform public.ll120_action('shift','{"value":"consent","shareAssignedClient":"yes"}');
 select id into strict hold from provider_shifts s where s.provider=identities[2] and s.ended is null;
 perform pg_temp.as_user(1);
 perform public.ll120_action('submit_place','{"address":"Synthetic test address","latitude":30.83601,"longitude":76.19324,"accuracy":10}');
 select id into strict place from service_places where client=identities[1];
 context:=jsonb_build_object('id',identities[2],'amount',100000,'confirm','yes','starts',now()+interval '1 day','pickup',place,'destination',place,'service',service_id,'minutes',60,'kind','FIXTURE_KIND');
 perform pg_temp.deny('book',context,'Verified service address required');
 perform pg_temp.as_user(3);
 perform public.ll120_action('place_review',jsonb_build_object('id',place,'value','samrala','confirmed','verified'));
 perform pg_temp.as_user(1);
 if 'FIXTURE_SERVICE' in ('Driver Only','Driver with Taxi') then
  perform pg_temp.deny('book',context-'destination','Verify a destination');
 end if;
 perform pg_temp.deny('book',context||'{"minutes":480}','Review the updated');
 context:=context||jsonb_build_object('requestId',gen_random_uuid());
 one:=(public.ll120_action('book',context)->>'id')::uuid;
 if (public.ll120_action('book',context)->>'id')::uuid<>one then raise exception 'Duplicate retry';end if;
 context:=context-'requestId';
 two:=(public.ll120_action('book',context||jsonb_build_object('starts',now()+interval '1 day 2 hours'))->>'id')::uuid;
 perform pg_temp.as_user(5);
 perform pg_temp.deny('book',context,'Verified service address required');
 if jsonb_array_length(public.ll120_read()->'bookings')<>0 then raise exception 'Ownership read failed';end if;
 perform pg_temp.as_user(2);
 perform pg_temp.deny('offer',jsonb_build_object('id',service_id,'amount',200000),'Resolve current requests');
 perform public.ll120_action('accept',jsonb_build_object('id',one));
 perform pg_temp.deny('accept',jsonb_build_object('id',two),'unavailable');
 perform public.ll120_action('location',jsonb_build_object('id',hold,'lat',30.77,'lon',76.12,'accuracy',12));
 perform pg_temp.as_user(1);
 update tracking_consents set share_assigned_client=false where shift=hold;
 if jsonb_array_length(public.ll120_read()->'locations')<>0 then raise exception 'Old consent leaked location';end if;
 update tracking_consents set share_assigned_client=true where shift=hold;
 if jsonb_array_length(public.ll120_read()->'locations')<>1 then raise exception 'Assigned location missing';end if;
 perform pg_temp.as_user(5);
 if jsonb_array_length(public.ll120_read()->'locations')<>0 then raise exception 'Location leaked';end if;
 perform pg_temp.as_user(2);
 perform public.ll120_action('en_route',jsonb_build_object('id',one));
 perform public.ll120_action('arrive',jsonb_build_object('id',one));
 perform pg_temp.deny('start',jsonb_build_object('id',one),'Unauthorised transition');
 perform pg_temp.as_user(3);
 perform pg_temp.deny('release_provider',jsonb_build_object('id',one),'Completion');
 perform pg_temp.as_user(1);
 perform pg_temp.deny('order',jsonb_build_object('id',one),'Real payments are disabled');
 perform public.ll120_action('pay',jsonb_build_object('id',one));
 perform pg_temp.deny('pay',jsonb_build_object('id',one),'Unauthorised transition');
 if (select count(*) from payments where booking=one and amount=120000)<>1
   or (select count(*) from collections where booking=one and amount=120000 and mode='Simulation')<>1
   or not exists(select from reconciliation_records where ref=one and expected=120000 and actual=120000)
 then raise exception 'Payment or reconciliation mismatch';end if;
 perform pg_temp.as_user(2);
 perform public.ll120_action('start',jsonb_build_object('id',one));
 if 'FIXTURE_KIND'='Collection' then
  perform pg_temp.deny('finish',jsonb_build_object('id',one),'handover');
  perform pg_temp.deny('handover_sample',jsonb_build_object('id',one),'collection first');
  perform public.ll120_action('collect_sample',jsonb_build_object('id',one));
  perform public.ll120_action('collect_sample',jsonb_build_object('id',one));
  perform public.ll120_action('handover_sample',jsonb_build_object('id',one));
  if (select count(*) from custody_events)<>2 then raise exception 'Incorrect handover history';end if;
 end if;
 perform public.ll120_action('finish',jsonb_build_object('id',one));
 perform pg_temp.deny('provider_payout','{}','eligible bookings');
 perform pg_temp.as_user(1);
 if jsonb_array_length(public.ll120_read()->'locations')<>0 then raise exception 'Location after completion';end if;
 perform public.ll120_action('confirm',jsonb_build_object('id',one));
 perform pg_temp.as_user(3);
 perform public.ll120_action('release_provider',jsonb_build_object('id',one));
 perform pg_temp.deny('release_provider',jsonb_build_object('id',one),'No releasable assignment');
 if not dispatch_ready(identities[2]) or exists(select from payouts) then raise exception 'Operational release should free dispatch without paying';end if;
 perform pg_temp.as_user(2);
 perform pg_temp.deny('provider_payout',jsonb_build_object('bookings',jsonb_build_array(one,two)),'eligible bookings');
 request_id:=(public.ll120_action('provider_payout',jsonb_build_object('bookings',jsonb_build_array(one),'amount',999999))->>'id')::uuid;
 if (select amount from provider_payouts where id=request_id)<>100000 then raise exception 'Incorrect provider amount';end if;
 perform pg_temp.deny('provider_payout',jsonb_build_object('bookings',jsonb_build_array(one)),'eligible bookings');
 perform pg_temp.deny('payout_review',jsonb_build_object('id',request_id),'Partner access only');
 perform pg_temp.as_user(3);
 perform public.ll120_action('payout_reject',jsonb_build_object('id',request_id,'value','Correction required'));
 perform pg_temp.as_user(2);
 request_id:=(public.ll120_action('provider_payout',jsonb_build_object('bookings',jsonb_build_array(one)))->>'id')::uuid;
 perform pg_temp.as_user(3);
 update auth.sessions set created_at=now()-interval '11 minutes' where id=(current_setting('request.jwt.claims')::jsonb->>'session_id')::uuid;
 perform pg_temp.deny('payout_review',jsonb_build_object('id',request_id),'fresh authenticator');
 update auth.sessions set created_at=now() where id=(current_setting('request.jwt.claims')::jsonb->>'session_id')::uuid;
 perform public.ll120_action('payout_review',jsonb_build_object('id',request_id));
 perform pg_temp.deny('payout_approve',jsonb_build_object('id',request_id),'Independent approval');
 perform pg_temp.as_user(4);
 perform public.ll120_action('payout_approve',jsonb_build_object('id',request_id));
 perform public.ll120_action('payout_process',jsonb_build_object('id',request_id));
 perform public.ll120_action('payout_settle',jsonb_build_object('id',request_id,'ref','SIM-FIXTURE12'));
 if not exists(select from payouts where booking=one and amount=100000)
 or not exists(select from commission_ledger where booking=one and harkirat=10000 and gurpreet=10000)
 then raise exception 'Reconciliation failed';end if;
 perform pg_temp.deny('payout_settle',jsonb_build_object('id',request_id,'ref','SIM-FIXTURE12'),'Independent approval');
 perform public.ll120_action('lab','{"value":"Blood","amount":10000}');
 if not exists(select from lab_commissions where amount=2000 and owner='Harkirat Singh')
  or (select count(*) from commission_ledger)<>1 then raise exception 'Separate laboratory ledger';end if;
 perform pg_temp.as_user(2);
 perform public.ll120_action('accept',jsonb_build_object('id',two));
 perform public.ll120_action('release_help',jsonb_build_object('id',two,'value','Unsafe location'));
 if not exists(select from tracking_consents where shift=hold and revoked is not null) then raise exception 'Tracking still enabled after help';end if;
 perform pg_temp.as_user(3);
 perform public.ll120_action('release_exception',jsonb_build_object('id',two,'value','Unsafe location'));
 if dispatch_ready(identities[2]) or not exists(select from assignments where booking=two and stage='Provider Released')
 or exists(select from payouts where booking=two) then raise exception 'Unsafe automatic availability or payment';end if;
 perform pg_temp.as_user(5);
 result:=public.ll120_read();
 if jsonb_array_length(result->'dispatch')<>0 or jsonb_array_length(result->'providerPayouts')<>0 then raise exception 'Cross-account private data';end if;
end$$;
rollback;
