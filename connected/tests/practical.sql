-- Executed ONLY in the disposable PostgreSQL copy, always within ROLLBACK.
set local search_path=ll11,pg_catalog;
do $$
declare
 ids uuid[]; i int; id1 uuid; id2 uuid; id3 uuid; id4 uuid; sid uuid;
 svc uuid; item uuid; req uuid; ref uuid; snap jsonb; quote jsonb; oid uuid; anchor date:=ist();
begin
 select array_agg(id order by id) into ids from auth.users;
 id1:=ids[1];id2:=ids[2];id3:=ids[3];id4:=ids[4];
 for i in 1..4 loop
 insert into profiles(id) values(ids[i]);
 insert into user_roles values(ids[i],(array['client','provider','admin','super'])[i],(array[null,null,'Gurpreet Singh Benipal','Harkirat Singh'])[i]);
 sid:=gen_random_uuid();
 insert into auth.sessions(id,user_id,created_at) values(sid,ids[i],now());
 insert into gateway_sessions values(sid,ids[i],now()+interval '1 hour');
 perform set_config('v11.claim'||i,jsonb_build_object('sub',ids[i],'session_id',sid)::text,true);
 end loop;
 if ist('2026-12-31 18:29:59Z')<>'2026-12-31' or ist('2026-12-31 18:30Z')<>'2027-01-01'
 or turn('2027-01-04','2026-12-28',1)<>2 or turn('2027-01-01','2026-12-31',2)<>1
 or turn('2028-03-01','2028-02-28',1)<>1 then raise exception 'IST parity';end if;
 perform set_config('request.jwt.claims',current_setting('v11.claim3'),true);
 snap:=public.ll11_read();
 if (snap->'balances'->0->>'net')::bigint<>0 or snap->>'mode'<>'Simulation' or jsonb_array_length(snap->'versions')<>0 then raise exception 'dirty baseline';end if;
 quote:=jsonb_build_object('start',anchor,'first',1,'holder1','Harkirat Singh','holder2','Gurpreet Singh Benipal');
 perform public.ll11_action('configure',quote);
 begin perform public.ll11_action('decide','{"version":1,"approve":true}');raise exception 'self';exception when others then if sqlerrm='self' then raise;end if;end;
 perform set_config('request.jwt.claims',current_setting('v11.claim4'),true);
 perform public.ll11_action('decide','{"version":1,"approve":true}');
 if seat_at(anchor) is distinct from 1 or seat_at(anchor+7) is distinct from 2 then raise exception 'calendar';end if;
 perform set_config('request.jwt.claims',current_setting('v11.claim1'),true);
 begin perform public.ll11_action('configure',quote);raise exception 'client write';exception when others then if sqlerrm='client write' then raise;end if;end;
 i:=1; for svc in select id from services loop
 perform set_config('request.jwt.claims',current_setting('v11.claim2'),true);
 perform public.ll11_action('offer',jsonb_build_object('id',svc,'amount',100000,'years',0,'radius',12,'daily',true));
 if not exists(select from agreement_acceptances) then perform public.ll11_action('agree',jsonb_build_object('value',(select hash from provider_agreements limit 1)));end if;
 perform set_config('request.jwt.claims',current_setting('v11.claim3'),true);
 perform public.ll11_action('verify',jsonb_build_object('id',id2,'scope','simulation'));
 perform set_config('request.jwt.claims',current_setting('v11.claim2'),true);
 perform public.ll11_action('hours',jsonb_build_object('starts',now()+i*interval '1 day','ends',now()+i*interval '1 day'+interval '2 hour'));
 perform public.ll11_action('shift','{}');
 perform set_config('request.jwt.claims',current_setting('v11.claim1'),true);
 item:=(public.ll11_action('book',jsonb_build_object('id',id2,'amount',100000,'confirm','yes','starts',now()+i*interval '1 day'))->>'id')::uuid;
 perform set_config('request.jwt.claims',current_setting('v11.claim2'),true);
 perform public.ll11_action('accept',jsonb_build_object('id',item));
 perform set_config('request.jwt.claims',current_setting('v11.claim1'),true);
 begin perform public.ll11_action('order',jsonb_build_object('id',item));raise exception 'pilot open';exception when others then if sqlerrm='pilot open' then raise;end if;end;
 if i=1 then
   insert into checkout_orders(booking,version,seat,holder,destination,amount,created,expires)
   values(item,1,1,'Test','NONROUTABLE',120000,now()-interval '16 min',now()-interval '1 min') returning id into oid;
   begin
     perform public.ll11_action('reference',jsonb_build_object('id',oid,'ref','EXPIREDTEST01'));
     raise exception 'accepted expired order';
   exception when raise_exception then if sqlerrm<>'Expired or unavailable' then raise;end if;end;
 end if;
 perform public.ll11_action('pay',jsonb_build_object('id',item));
 perform set_config('request.jwt.claims',current_setting('v11.claim2'),true);
 perform public.ll11_action('start',jsonb_build_object('id',item));
 perform public.ll11_action('finish',jsonb_build_object('id',item));
 perform set_config('request.jwt.claims',current_setting('v11.claim1'),true);
 perform public.ll11_action('confirm',jsonb_build_object('id',item));
 perform set_config('request.jwt.claims',current_setting('v11.claim2'),true);
 perform public.ll11_action('payout_signal',jsonb_build_object('id',item));
 perform public.ll11_action('offline','{}');
 perform set_config('request.jwt.claims',current_setting('v11.claim3'),true);
 req:=(public.ll11_action('request',jsonb_build_object('id',item,'kind','Payout','value','Prototype'))->>'id')::uuid;
 begin perform public.ll11_action('approve',jsonb_build_object('id',req));raise exception 'self payout';exception when others then if sqlerrm='self payout' then raise;end if;end;
 perform set_config('request.jwt.claims',current_setting('v11.claim4'),true);
 perform public.ll11_action('approve',jsonb_build_object('id',req));
 begin perform public.ll11_action('approve',jsonb_build_object('id',req));raise exception 'duplicate';exception when unique_violation then null;end;
 i:=i+1;
 end loop;
 perform public.ll11_action('lab','{"value":"Urine","amount":10000}');
 if (select sum(amount) from lab_commissions)<>2000 then raise exception 'lab';end if;
 snap:=public.ll11_read();
 if (snap->'balances'->0->>'simulated')::bigint<>480000 or (snap->'balances'->0->>'net')::bigint<>40000 or (snap->'balances'->1->>'allocation')::bigint<>40000 or (select count(*) from payouts)<>4 then raise exception 'ledger';end if;
 req:=(public.ll11_action('settle','{"sender":1,"amount":40000,"ref":"SETTLE-TEST"}')->>'id')::uuid;
 begin perform public.ll11_action('sign_settlement',jsonb_build_object('id',req));raise exception 'self settle';exception when others then if sqlerrm='self settle' then raise;end if;end;
 perform set_config('request.jwt.claims',current_setting('v11.claim3'),true);
 perform public.ll11_action('sign_settlement',jsonb_build_object('id',req));
 if (balances(ist())->0->>'net')::bigint<>0 then raise exception 'cash';end if;
 begin
   perform public.ll11_action('sign_settlement',jsonb_build_object('id',req));
   raise exception 'settled twice';
 exception when raise_exception then if sqlerrm<>'Other partner and current balance required' then raise;end if;end;
 perform public.ll11_action('close','{}');
 begin perform public.ll11_action('close','{}');raise exception 'duplicate closing';exception when unique_violation then null;end;
 perform public.ll11_action('configure',quote||jsonb_build_object('override_day',anchor+1,'override_seat',1));
 if seat_at(anchor+1)<>2 then raise exception 'unsigned override';end if;
 perform set_config('request.jwt.claims',current_setting('v11.claim4'),true);
 perform public.ll11_action('decide','{"version":2,"approve":true}');
 if seat_at(anchor+1) is distinct from 1 or seat_at(anchor+3) is distinct from 2 then raise exception 'override changed anchor';end if;
 begin perform public.ll11_action('configure',quote||'{"pilot":true}');
 raise exception 'pilot enabled';exception when raise_exception then if sqlerrm<>'Real payments are disabled for this deployment' then raise;end if;end;
 -- Database invariants with a non-routable marker. No VPA or QR is created.
 insert into checkout_orders(booking,version,seat,holder,destination,amount) values(item,1,1,'Test','NONROUTABLE',120000) returning id into oid;
 insert into payment_refs(order_id,ref) values(oid,'TESTREFERENCE');
 begin update checkout_orders set seat=2 where id=oid;raise exception 'redirect';exception when others then if sqlerrm='redirect' then raise;end if;end;
 insert into checkout_orders(booking,version,seat,holder,destination,amount) values(item,1,2,'Test','NONROUTABLE',120000) returning id into oid;
 begin insert into payment_refs(order_id,ref) values(oid,'TESTREFERENCE');raise exception 'duplicate ref';exception when unique_violation then null;end;
end$$;
