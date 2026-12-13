begin;
do $$
declare
 v_provider uuid; v_client uuid; sessions jsonb; v_start timestamptz:=now()+interval '35 days';
 order_ref jsonb; approval_ref jsonb; v_status text; offer jsonb;
begin
select client,provider into strict v_client,v_provider from ll.bookings where status='Released' limit 1;
select jsonb_object_agg(r.role,json_build_object('sub',r.id,'session_id',s.id)::text) into sessions
from ll.user_roles r join auth.sessions s on s.user_id=r.id where r.partner is not null or r.id in (v_client,v_provider);
perform set_config('request.jwt.claims',sessions->>'provider',true);
perform public.ll_action('hours',jsonb_build_object('starts',v_start,'ends',v_start+interval '6 hours'));
perform public.ll_action('shift');
perform set_config('request.jwt.claims',sessions->>'client',true);
offer:=jsonb_build_object('id',v_provider,'amount',100000,'confirm','yes','starts',v_start);
order_ref:=public.ll_action('book',offer);
perform public.ll_action('reschedule',order_ref||jsonb_build_object('starts',v_start+interval '1 hour'));
perform public.ll_action('cancel',order_ref);
order_ref:=public.ll_action('book',offer);
perform set_config('request.jwt.claims',sessions->>'provider',true);
perform public.ll_action('reject',order_ref);
perform set_config('request.jwt.claims',sessions->>'client',true);
order_ref:=public.ll_action('book',offer);
perform set_config('request.jwt.claims',sessions->>'provider',true);
perform public.ll_action('accept',order_ref);
perform set_config('request.jwt.claims',sessions->>'client',true);
perform public.ll_action('pay',order_ref);
perform set_config('request.jwt.claims',sessions->>'admin',true);
approval_ref:=public.ll_action('request',order_ref||'{"kind":"Refund","amount":1,"value":"Demo refund"}'::jsonb);
perform set_config('request.jwt.claims',sessions->>'provider',true);
begin
perform public.ll_action('start',order_ref);
raise exception 'unexpected start';
exception when raise_exception then if sqlerrm<>'Refund awaiting joint approval' then raise;end if;end;
perform set_config('request.jwt.claims',sessions->>'super',true);
perform public.ll_action('approve',approval_ref);
select status into strict v_status from ll.bookings where id=(order_ref->>'id')::uuid;
if v_status<>'Refunded' or not exists(select from ll.financial_journals where ref=(approval_ref->>'id')::uuid and amount=120000) then raise exception 'invalid refund';end if;
end$$;
rollback;
