-- Apply once after the v1.2 management identities migration, in one transaction.
set local search_path=ll120,pg_catalog;
alter table management_members add column email_activated boolean not null default false;
create function public.ll130_invited(proof text, address text) returns boolean
language plpgsql security definer set search_path=ll120,pg_catalog as $$
begin
 perform gateway_check(proof);
 return exists(select from management_members where email=lower(address)
   and state in ('invited','pending','approved'));
end$$;
revoke all on function public.ll130_invited(text,text) from public,authenticated;
grant execute on function public.ll130_invited(text,text) to anon;

create or replace function public.ll120_auth_limit(proof text, operation text, account_key text,
 network_key text, legacy_key text default null, successful boolean default false)
returns integer language plpgsql security definer set search_path=ll120,pg_catalog as $$
declare
 account_cap int;
 network_cap int;
 stamp timestamptz:=now();
 period interval:='15 minutes';
 wait int;
begin
 if proof is null or not exists(select from gateway_keys where digest=encode(sha256(convert_to(proof,'UTF8')),'hex')) then
  raise exception 'Gateway required' using errcode='42501';
 end if;
 if account_key is null or network_key is null or account_key=network_key
    or account_key !~ '^[0-9a-f]{64}$' or network_key !~ '^[0-9a-f]{64}$'
    or (legacy_key is not null and legacy_key !~ '^[0-9a-f]{64}$') then
  raise exception 'Invalid authentication scope';
 end if;
 case operation
  when 'password' then account_cap:=5; network_cap:=60;
  when 'signup' then account_cap:=3; network_cap:=24;
  when 'recovery' then account_cap:=3; network_cap:=24;
  when 'google_start' then account_cap:=30; network_cap:=30;
  when 'google_finish' then account_cap:=30; network_cap:=30;
  when 'email_send' then account_cap:=3; network_cap:=24;
  when 'email_verify' then account_cap:=5; network_cap:=40;
  when 'factor' then account_cap:=5; network_cap:=40;
  else raise exception 'Invalid authentication operation';
 end case;
 perform pg_advisory_xact_lock(hashtextextended(k,120121))
 from (select unnest(array[account_key,network_key]) as k order by 1) keys;
 if successful then
  update auth_buckets set attempts=case when key=account_key then 0 else greatest(0,attempts-1) end
   where key in (account_key,network_key) and started>stamp-period;
  return 0;
 end if;
 -- Carry active legacy account locks without carrying the shared-IP lock.
 if operation='password' and legacy_key is not null then
  insert into auth_buckets(key,started,attempts)
   select account_key,started,least(attempts,5) from login_rate_limits
   where key=legacy_key and attempts>=5 and started>stamp-period
   on conflict do nothing;
 end if;
 select max(ceil(extract(epoch from started+period-stamp)))::int into wait from auth_buckets
 where started>stamp-period and ((key=account_key and attempts>=account_cap)
                              or (key=network_key and attempts>=network_cap));
 if coalesce(wait,0)>0 then return wait;end if;
 insert into auth_buckets as old(key,started,attempts)
 values(account_key,stamp,1),(network_key,stamp,1)
 on conflict(key) do update set
  attempts=case when old.started<=stamp-period then 1 else old.attempts+1 end,
  started=case when old.started<=stamp-period then stamp else old.started end;
 return 0;
end$$;
revoke all on function public.ll120_auth_limit(text,text,text,text,text,boolean) from public,authenticated;
grant execute on function public.ll120_auth_limit(text,text,text,text,text,boolean) to anon;

create or replace function public.ll120_management_context(proof text, google_callback boolean)
returns jsonb language plpgsql security definer set search_path=ll120,pg_catalog as $$
declare member management_members; uid uuid:=auth.uid();
 sid uuid:=(current_setting('request.jwt.claims',true)::jsonb->>'session_id')::uuid;
begin
 perform gateway_check(proof);
 select m.* into member from management_members m join auth.users u on lower(u.email)=m.email
 join auth.sessions s on s.user_id=u.id and s.id=sid
 where u.id=uid and u.email_confirmed_at is not null and coalesce(u.banned_until,now())<=now()
 and s.created_at>now()-interval '10 minutes' for update of m;
 if not found then return null;end if;
 if member.state in ('suspended','revoked') or (member.subject is not null and member.subject<>uid)
 then return jsonb_build_object('status','denied');end if;
 if member.state='invited' then
  -- The API accepts only the result of its own fresh exchange. Email/password
  -- alone cannot claim a seat. The email OTP must be in this session's AMR.
  if not (
    (google_callback and exists(select from google_verified(uid) v where v.verified_email=member.email))
    or (not google_callback and exists(
      select from jsonb_array_elements(current_setting('request.jwt.claims',true)::jsonb->'amr') as a(method)
      where method->>'method'='otp' and (method->>'timestamp')::bigint
        between extract(epoch from now()-interval '2 minutes') and extract(epoch from now()+interval '30 seconds')
    ))
  ) then return jsonb_build_object('status','activation');end if;
  update management_members set subject=uid,email_activated=not google_callback,state=case when role='super' then 'approved' else 'pending' end
   where email=member.email returning * into member;
  insert into audit_logs(actor,op,target)
   select r.id,'activate_verified_management',uid from user_roles r join collection_profiles p using(partner)
   where p.seat=member.seat;
 end if;
 if member.subject is distinct from uid then return jsonb_build_object('status','denied');end if;
 if member.state='pending' then return jsonb_build_object('status','pending');end if;
 if not exists(select from user_roles r join profiles p using(id) join collection_profiles c using(partner)
    where c.seat=member.seat and p.active) then return jsonb_build_object('status','denied');end if;
 return jsonb_build_object('status','approved','role',member.role,'subject',uid);
end$$;
revoke all on function public.ll120_management_context(text,boolean) from public,anon;
grant execute on function public.ll120_management_context(text,boolean) to authenticated;

create or replace function ll120.principal()
returns uuid language sql stable security definer set search_path=ll120,pg_catalog as $$
 select p.id from gateway_sessions g
 join profiles p on p.id=g.account join user_roles r on r.id=p.id
 join auth.sessions s on s.id=g.session_id join auth.users u on u.id=s.user_id
 where g.session_id=(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'session_id')::uuid
 and s.user_id=auth.uid() and coalesce(g.subject,g.account)=s.user_id and g.expires_at>now()
 and p.active and u.email_confirmed_at is not null and coalesce(u.banned_until,now())<=now()
 and (r.partner is null or g.second_factor)
 and case when g.management_role is not null then exists(
   select from management_members b join collection_profiles seat on seat.seat=b.seat
   join auth.users linked on linked.id=b.subject and lower(linked.email)=b.email
   where (b.email_activated or exists(select from google_verified(b.subject) i where i.verified_email=b.email))
     and b.subject=s.user_id and seat.partner=r.partner and b.role=g.management_role and b.state='approved')
 when g.subject is null then true else exists(
   select from oauth_identity_bindings b join lateral google_verified(b.subject) i on i.provider_subject=b.google_subject
   where b.subject=s.user_id and b.actor=g.account and b.email=i.verified_email and b.state='approved') end
$$;

notify pgrst,'reload schema';
