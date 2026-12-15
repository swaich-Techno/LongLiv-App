-- Loaded only in a disposable transaction after the OAuth routing migration.
set local search_path=ll120,pg_catalog;
do $$
declare
 member uuid;
 login uuid;
 role_name text;
 email_address text;
 proof text:='disposable-public-oauth-proof';
begin
 update gateway_keys set digest=encode(sha256(convert_to(proof,'UTF8')),'hex');
 foreach role_name in array array['client','provider'] loop
  member:=gen_random_uuid();
  login:=gen_random_uuid();
  email_address:=role_name||'-route@example.test';
  insert into auth.users(id,email,email_confirmed_at) values(member,email_address,now());
  insert into auth.identities(user_id,provider,provider_id,identity_data)
   values(member,'google',member::text,jsonb_build_object('email',email_address,'email_verified',true,'sub',member::text));
  insert into auth.sessions(id,user_id,created_at) values(login,member,now());
  insert into profiles(id) values(member);
  insert into user_roles(id,role) values(member,role_name);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',member,'session_id',login,
   'exp',floor(extract(epoch from now()+interval '1 hour')))::text,true);
  if public.ll120_oauth_role(proof,true) is distinct from role_name then raise exception 'Public role was not routed';end if;
  if exists(select from oauth_identity_bindings where subject=member) or who() is not null then
   raise exception 'Role resolution created an invitation or authorised a raw token';end if;
  perform public.ll120_oauth_grant(proof,false,null);
  if who() is distinct from role_name then raise exception 'Public role grant failed';end if;
  if public.ll120_oauth_role(proof,true) is distinct from role_name then raise exception 'Bound public role was not routed';end if;
 end loop;
end$$;
