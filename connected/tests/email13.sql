set local search_path=ll120,pg_catalog;
do $$
declare proof text:='isolated-limits'; step integer; operation text; threshold int;
begin
 update gateway_keys set digest=encode(sha256(convert_to(proof,'UTF8')),'hex');
 foreach operation in array array['email_send','email_verify'] loop
  threshold:=case operation when 'email_send' then 3 else 5 end;
  for step in 1..threshold+1 loop
   if (public.ll120_auth_limit(proof,operation,repeat(md5(operation),2),repeat(md5(operation||'ip'),2))>0)
     is distinct from (step>threshold) then raise exception 'Incorrect limit';end if;
  end loop;
 end loop;
end$$;
