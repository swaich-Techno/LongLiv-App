-- Staging-only test. Impersonate two already authenticated synthetic sessions
-- inside a rolled-back transaction to cover the remaining request types.
begin;
do $$
declare
 test_maker uuid; test_checker uuid; maker_claim text; checker_claim text;
 ticket jsonb; kind_name text; victim uuid; victim_claim text;
begin
select id into strict test_maker from ll.user_roles where role='admin';
select id into strict test_checker from ll.user_roles where role='super';
select id into strict victim from ll.providers limit 1;
select json_build_object('sub',user_id,'session_id',id)::text into strict maker_claim from auth.sessions where user_id=test_maker order by created_at desc limit 1;
select json_build_object('sub',user_id,'session_id',id)::text into strict checker_claim from auth.sessions where user_id=test_checker order by created_at desc limit 1;
select json_build_object('sub',user_id,'session_id',id)::text into strict victim_claim from auth.sessions where user_id=victim order by created_at desc limit 1;
foreach kind_name in array array['Beneficiary','Distribution','Expense','Adjustment','Withdrawal'] loop
 perform set_config('request.jwt.claims',maker_claim,true);
 ticket:=public.ll_action('request',jsonb_build_object('kind',kind_name,'amount',100,'value','Synthetic review'));
 begin
 perform public.ll_action('approve',ticket);
 raise exception 'self approval was accepted';
 exception when raise_exception then if sqlerrm<>'Self approval forbidden' then raise;end if;end;
 perform set_config('request.jwt.claims',checker_claim,true);
 perform public.ll_action('approve',ticket||'{"amount":200}'::jsonb);
 if not exists(select from ll.payout_requests f join ll.financial_approvals a on f.id=a.request where f.id=(ticket->>'id')::uuid and f.amount=100 and a.checker=test_checker) then raise exception 'material value changed';end if;
end loop;
perform public.ll_action('suspend',jsonb_build_object('id',victim));
perform set_config('request.jwt.claims',victim_claim,true);
if ll.who() is not null then raise exception 'suspension failed';end if;
perform set_config('request.jwt.claims',checker_claim,true);
begin
perform public.ll_action('suspend',jsonb_build_object('id',test_maker));
raise exception 'partner suspension permitted';
exception when raise_exception then if sqlerrm<>'Protected partner identity' then raise;end if;end;
end$$;
rollback;
