-- Use only in a disposable auth/session fixture after the v1.2 SQL bundle.
begin;
set local search_path=ll120,pg_catalog;
do $$
declare
 owner_b uuid:=gen_random_uuid(); admin_b uuid:=gen_random_uuid();
 owner_auth uuid:=gen_random_uuid(); admin_auth uuid:=gen_random_uuid();
 owner_session uuid:=gen_random_uuid(); admin_session uuid:=gen_random_uuid();
 seed text:='disposable-pkce-fixture-proof'; tick bigint:=floor(extract(epoch from clock_timestamp())/30);
begin
 insert into auth.users(id,email,email_confirmed_at) values
  (owner_b,'canonical-super@example.test',now()),(admin_b,'canonical-admin@example.test',now()),
  (owner_auth,'owner@example.test',now()),(admin_auth,'admin@example.test',now());
 insert into auth.identities(user_id,provider,provider_id,identity_data) values
  (owner_auth,'google','test-owner', '{"email":"owner@example.test","email_verified":true,"sub":"test-owner"}'),
  (admin_auth,'google','test-admin','{"email":"admin@example.test","email_verified":true,"sub":"test-admin"}');
 insert into auth.sessions(id,user_id,created_at) values(owner_session,owner_auth,now()),(admin_session,admin_auth,now());
 insert into profiles(id) values(owner_b),(admin_b);
 insert into user_roles(id,role,partner) values(owner_b,'super','Harkirat Singh'),(admin_b,'admin','Gurpreet Singh Benipal');
 update gateway_keys set digest=encode(sha256(convert_to(seed,'UTF8')),'hex');
 perform public.ll120_set_oauth_owner(seed,'owner@example.test');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_auth,'session_id',owner_session,
  'exp',floor(extract(epoch from now()+interval '1 hour')))::text,true);
 if who() is not null or public.ll120_oauth_role(seed,true)<>'super' then raise exception 'Owner must have a pending, unapproved session';end if;
 begin
   perform public.ll120_oauth_grant(seed,true,null);
   raise exception 'Owner allowed without MFA';
 exception when raise_exception then if sqlerrm<>'Authenticator required' then raise;end if;end;
 perform public.ll120_oauth_grant(seed,true,tick);
 if who()<>'super' or principal()<>owner_b or public.ll120_read()->'me'->>'id'<>owner_b::text then
  raise exception 'Google alias must retain canonical ownership';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',admin_auth,'session_id',admin_session,
  'exp',floor(extract(epoch from now()+interval '1 hour')))::text,true);
 if public.ll120_oauth_role(seed,true)<>'pending' or who() is not null then raise exception 'Google cannot grant admin automatically';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_auth,'session_id',owner_session,
  'exp',floor(extract(epoch from now()+interval '1 hour')))::text,true);
 perform public.ll120_admin_control(admin_auth,'approve');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',admin_auth,'session_id',admin_session,
  'exp',floor(extract(epoch from now()+interval '1 hour')))::text,true);
 perform public.ll120_oauth_grant(seed,true,tick);
 if who()<>'admin' or principal()<>admin_b then raise exception 'Canonical admin link failed';end if;
 begin
   perform public.ll120_admin_control(admin_auth,'restore');
   raise exception 'Admin allowed to control own identity';
 exception when raise_exception then if sqlerrm<>'Super Admin only' then raise;end if;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_auth,'session_id',owner_session,
  'exp',floor(extract(epoch from now()+interval '1 hour')))::text,true);
 perform public.ll120_admin_control(admin_auth,'suspend');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',admin_auth,'session_id',admin_session,
  'exp',floor(extract(epoch from now()+interval '1 hour')))::text,true);
 if who() is not null then raise exception 'Suspended alias retained access';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_auth,'session_id',owner_session,
  'exp',floor(extract(epoch from now()+interval '1 hour')))::text,true);
 perform public.ll120_admin_control(admin_auth,'revoke');
 perform public.ll120_revoke();
 if who() is not null then raise exception 'Revocation did not end the owner session';end if;
end$$;
rollback;
