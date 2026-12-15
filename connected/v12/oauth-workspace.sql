-- Route verified existing public identities before considering a management invitation.
create or replace function public.ll120_oauth_role(proof text, management boolean)
returns text language plpgsql security definer set search_path=ll120,pg_catalog as $$
declare u uuid:=auth.uid(); i record; binding oauth_identity_bindings; target_role text;
begin
 if proof is null or not exists(select from gateway_keys where digest=encode(sha256(convert_to(proof,'UTF8')),'hex')) then raise exception 'Gateway required';end if;
 select * into strict i from google_verified(u);
 select * into binding from oauth_identity_bindings where subject=u;
 if binding.state in ('suspended','revoked') then return 'denied';end if;
 if binding.state='approved' then
  select r.role into target_role from user_roles r join profiles p using(id) where r.id=binding.actor and p.active;
  return coalesce(target_role,'denied');
 end if;
 if exists(select from oauth_owner where expected_email=i.verified_email) then return 'super';end if;
 -- Existing client and provider accounts must not be queued for an Admin
 -- invitation just because they opened the management sign-in screen.
 select case when p.active then r.role else 'denied' end into target_role
  from user_roles r join profiles p using(id) where r.id=u and r.partner is null;
 if target_role is not null then return target_role;end if;
 if management then
  insert into oauth_identity_bindings(subject,google_subject,state,email)
   values(u,i.provider_subject,'pending',i.verified_email) on conflict(subject) do nothing;
  return 'pending';
 end if;
 select role into target_role from user_roles where id=u;
 return coalesce(target_role,'client');
end$$;

notify pgrst,'reload schema';
