set local search_path=ll120,pg_catalog;
do $$
declare
 proof text:='disposable-rate-fixture';
 shared_network text:=repeat('b',64);
 first_account text:=repeat('1',64);
 second_account text:=repeat('2',64);
 legacy_account text:=repeat('3',64);
 attempt int;
begin
 update gateway_keys set digest=encode(sha256(convert_to(proof,'UTF8')),'hex');
 -- A password lock must not carry over to another account, or from recovery.
 for attempt in 1..5 loop
  if public.ll120_auth_limit(proof,'password',first_account,shared_network)<>0 then
   raise exception 'Initial password attempt was blocked';
  end if;
 end loop;
 if public.ll120_auth_limit(proof,'password',first_account,shared_network)<=0 then
  raise exception 'Sixth password attempt was not blocked';
 end if;
 if public.ll120_auth_limit(proof,'password',second_account,shared_network)<>0 then
  raise exception 'A shared connection blocked another account';
 end if;
 perform public.ll120_auth_limit(proof,'recovery',repeat('c',64),repeat('d',64));
 perform public.ll120_auth_limit(proof,'signup',repeat('e',64),repeat('f',64));
 if (select attempts from auth_buckets where key=second_account)<>1 then
  raise exception 'Non-password operation affected password attempts';
 end if;
 perform public.ll120_auth_limit(proof,'password',second_account,shared_network,null,true);
 if (select attempts from auth_buckets where key=second_account)<>0
 or (select attempts from auth_buckets where key=first_account)<>5 then
  raise exception 'Success reset the wrong account';
 end if;
 insert into login_rate_limits(key,started,attempts) values(legacy_account,now(),6);
 if public.ll120_auth_limit(proof,'password',repeat('4',64),shared_network,legacy_account)<=0 then
  raise exception 'An active legacy account lock was lost';
 end if;
end$$;
