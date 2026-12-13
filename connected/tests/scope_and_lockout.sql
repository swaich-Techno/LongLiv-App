-- Private synthetic data checks. All mutations roll back.
begin;
do $$
declare
 v_test uuid:=gen_random_uuid(); v_evt jsonb; v_reply jsonb;
 v_customer uuid; v_helper uuid; v_owner uuid; v_other uuid; v_booking uuid;
 subject uuid; v_session uuid; v_data jsonb; v_shift uuid; v_partner uuid; v_req uuid;
begin
 v_evt:=jsonb_build_object('valid',false,'user_id',v_test);
 for i in 1..5 loop
    v_reply:=public.ll_password_check(v_evt);
    if (i<5 and v_reply->>'decision'<>'continue') or
       (i=5 and v_reply->>'decision'<>'reject') then raise exception 'Counter failure';end if;
 end loop;
 if (public.ll_password_check(v_evt||'{"valid":true}'::jsonb)->>'decision') <> 'reject' then raise exception 'Lockout ineffective';end if;
 update ll.login_rate_limits set started=clock_timestamp()-interval '15 minutes 1 second'
 where key='auth:password:'||v_test;
 if (public.ll_password_check(v_evt||'{"valid":true}'::jsonb)->>'decision') <> 'continue' then raise exception 'Lockout failed to expire';end if;
 if has_function_privilege('anon','public.ll_password_check(jsonb)','execute') or has_function_privilege('authenticated','public.ll_password_check(jsonb)','execute') then raise exception 'Hook callable from a user role'; end if;
 select id,client,provider into strict v_booking,v_customer,v_helper from ll.bookings where status='Released' limit 1;
 select id into strict v_owner from ll.user_roles where role='super';
 select id into strict v_partner from ll.user_roles where role='admin';
 select id into strict v_other from ll.user_roles r where role='client' and id<>v_customer and exists(select from auth.sessions where user_id=r.id) limit 1;
 select id into strict v_req from ll.payout_requests where booking=v_booking;
 foreach subject in array array[v_customer,v_helper,v_other,v_owner,v_partner] loop
   select id into strict v_session from auth.sessions where user_id=subject order by created_at desc limit 1;
   perform set_config('request.jwt.claims',jsonb_build_object('sub',subject,'session_id',v_session)::text,true);
   v_data:=public.ll_read();
   if ((v_data->'bookings') @> jsonb_build_array(jsonb_build_object('id',v_booking))) is distinct from (subject<>v_other) then raise exception 'Booking isolation';end if;
   if subject<>v_owner and jsonb_array_length(v_data->'lab')>0 then raise exception 'Lab scope';end if;
   if subject=v_owner and not (v_data->'lab' @> '[{"amount":2000}]'::jsonb) then raise exception 'Lab report'; end if;
   if subject in (v_partner,v_owner) and not (v_data->'ledger' @> '[{"gross":20000,"harkirat":10000,"gurpreet":10000}]'::jsonb) then raise exception 'Shared ledger';end if;
   if v_data::text like '%"phone":%' or v_data::text like '%"0000000000"%' then raise exception 'Contact privacy';end if;
   if subject=v_helper then
     if not exists(select from ll.agreement_acceptances a join ll.provider_agreements g using(hash,version) join ll.providers p on p.id=a.provider where p.id=subject and p.verified) then raise exception 'Missing verification';end if;
     perform public.ll_action('shift','{"value":"consent"}'::jsonb);
     select id into strict v_shift from ll.provider_shifts where provider=subject and ended is null;
     perform public.ll_action('offline');
     if not exists(select from ll.tracking_sessions t join ll.tracking_consents c using(shift) where t.shift=v_shift and c.revoked is not null and t.stopped is not null) then raise exception 'Consent remained active';end if;
     begin
       perform public.ll_action('location',jsonb_build_object('id',v_shift));
       raise exception 'Off shift access';
     exception when no_data_found then null;end;
   end if;
   if subject in (v_partner,v_owner) then
     begin
       perform public.ll_action('approve',jsonb_build_object('id',v_req));
       raise exception 'Duplicate approval permitted';
     exception when unique_violation then null;when raise_exception then if sqlerrm<>'Self approval forbidden' then raise;end if;end;
   end if;
 end loop;
end$$;
rollback;
