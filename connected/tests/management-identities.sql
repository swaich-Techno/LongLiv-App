set local search_path=ll120,pg_catalog;
do $$
declare
 owner_id uuid:=gen_random_uuid(); partner_id uuid:=gen_random_uuid();
 owner_user uuid:=gen_random_uuid(); ops_user uuid:=gen_random_uuid(); partner_user uuid:=gen_random_uuid();
 owner_login uuid:=gen_random_uuid(); ops_login uuid:=gen_random_uuid(); partner_login uuid:=gen_random_uuid();
 public_user uuid:=gen_random_uuid(); public_login uuid:=gen_random_uuid();
 proof text:='disposable-management-proof'; fresh bigint:=extract(epoch from now())::bigint;
 exp bigint:=extract(epoch from now()+interval '30 minutes')::bigint;
 remaining int;
begin
 update gateway_keys set digest=encode(sha256(convert_to(proof,'UTF8')),'hex');
 insert into auth.users(id,email,email_confirmed_at) values
 (owner_id,'canonical-super-fixture@example.test',now()),(partner_id,'canonical-admin-fixture@example.test',now()),
 (owner_user,'verified-owner-fixture@example.test',now()),(ops_user,'verified-operations-fixture@example.test',now()),
 (partner_user,'verified-partner-fixture@example.test',now()),(public_user,'verified-public-fixture@example.test',now());
 insert into profiles(id) values(owner_id),(partner_id);
 insert into user_roles(id,role,partner) values(owner_id,'super','Harkirat Singh'),(partner_id,'admin','Gurpreet Singh Benipal');
 insert into auth.identities(user_id,provider,provider_id,identity_data)
 select id,'google',id::text,jsonb_build_object('sub',id::text,'email',email,'email_verified',true)
 from auth.users where id=any(array[owner_user,ops_user,partner_user,public_user]);
 insert into auth.sessions(id,user_id,created_at) values
 (owner_login,owner_user,now()),(ops_login,ops_user,now()),(partner_login,partner_user,now()),(public_login,public_user,now());
 perform public.ll120_set_oauth_owner(proof,'verified-owner-fixture@example.test');
 perform public.ll120_seed_management(proof,'[
  {"email":"verified-owner-fixture@example.test","seat":1,"role":"super","operational_only":false},
  {"email":"verified-operations-fixture@example.test","seat":1,"role":"admin","operational_only":true},
  {"email":"verified-partner-fixture@example.test","seat":2,"role":"admin","operational_only":false}]');

 perform set_config('request.jwt.claims',jsonb_build_object('sub',public_user,'session_id',public_login,'exp',exp,'aal','aal2')::text,true);
 if public.ll120_management_context(proof,true) is not null then raise exception 'Public identity was promoted';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_user,'session_id',owner_login,'exp',exp,'aal','aal1')::text,true);
 if public.ll120_management_context(proof,false)->>'status'<>'activation' then raise exception 'Unverified owner setup';end if;
 if public.ll120_management_context(proof,true)->>'status'<>'approved' then raise exception 'Verified owner was unable to activate';end if;
 begin
  perform public.ll120_grant_management(proof);
  raise exception 'Primary authentication granted a management session';
 exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_user,'session_id',owner_login,'exp',exp,'aal','aal2',
  'amr',jsonb_build_array(jsonb_build_object('method','totp','timestamp',fresh)))::text,true);
 perform public.ll120_grant_management(proof);
 if who() is distinct from 'super' or myseat() is distinct from 1 then raise exception 'Owner mapping incorrect';end if;

 perform set_config('request.jwt.claims',jsonb_build_object('sub',ops_user,'session_id',ops_login,'exp',exp,'aal','aal2',
  'amr',jsonb_build_array(jsonb_build_object('method','totp','timestamp',fresh)))::text,true);
 if public.ll120_management_context(proof,true)->>'status'<>'pending' or who() is not null then raise exception 'Operations Admin skipped approval';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_user,'session_id',owner_login,'exp',exp)::text,true);
 perform public.ll120_admin_control(ops_user,'approve');

 perform set_config('request.jwt.claims',jsonb_build_object('sub',ops_user,'session_id',ops_login,'exp',exp,'aal','aal2',
  'amr',jsonb_build_array(jsonb_build_object('method','totp','timestamp',fresh)))::text,true);
 perform public.ll120_grant_management(proof);
 if who() is distinct from 'admin' or principal() is distinct from owner_id or myseat() is not null
 or (public.ll120_read()->'me'->>'operationalOnly') is distinct from 'true'
 then raise exception 'Operations Admin acquired partner authority';end if;
 begin
  perform public.ll120_action('approve','{}');
  raise exception 'Operations Admin could approve a financial request';
 exception when insufficient_privilege then null;end;
 perform public.ll120_revoke();
 perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_user,'session_id',owner_login,'exp',exp)::text,true);
 if who() is distinct from 'super' then raise exception 'Operations Admin revoked the owner session';end if;
 perform public.ll120_admin_control(ops_user,'suspend');
 perform public.ll120_admin_control(ops_user,'revoke');

 perform set_config('request.jwt.claims',jsonb_build_object('sub',partner_user,'session_id',partner_login,'exp',exp,'aal','aal2',
  'amr',jsonb_build_array(jsonb_build_object('method','totp','timestamp',fresh)))::text,true);
 if public.ll120_management_context(proof,true)->>'status'<>'pending' then raise exception 'Partner skipped approval';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_user,'session_id',owner_login,'exp',exp)::text,true);
 perform public.ll120_admin_control(partner_user,'approve');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',partner_user,'session_id',partner_login,'exp',exp,'aal','aal2',
  'amr',jsonb_build_array(jsonb_build_object('method','totp','timestamp',fresh)))::text,true);
 perform public.ll120_grant_management(proof);
 if who() is distinct from 'admin' or principal() is distinct from partner_id or myseat() is distinct from 2
 then raise exception 'The independent partner mapping failed';end if;
 select count(*) into remaining from user_roles where partner is not null;
 if remaining<>2 then raise exception 'Unexpected financial identity';end if;
end$$;
