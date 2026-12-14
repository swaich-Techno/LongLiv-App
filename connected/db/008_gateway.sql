-- Dedicated deployment credential. Never put the plaintext in a migration.
begin;
create table ll.gateway_keys (
 singleton boolean primary key default true check (singleton),
 digest text not null check (digest ~ '^[0-9a-f]{64}$')
);
create table ll.migrations (
 filename text primary key, sha256 text not null, applied_at timestamptz not null default now()
);
alter table ll.gateway_keys enable row level security;
alter table ll.migrations enable row level security;
revoke all on ll.gateway_keys,ll.migrations from public,anon,authenticated;
create function public.ll_gateway_limit(proof text,keys text[],success boolean)
returns integer language plpgsql security definer set search_path=pg_catalog,ll as $$
begin
 if proof is null or not exists (
   select from ll.gateway_keys where digest=encode(sha256(convert_to(proof,'UTF8')),'hex')
 ) then raise exception 'Gateway authentication required' using errcode='42501'; end if;
 if keys is null or cardinality(keys)<>3 or array_lower(keys,1)<>1
    or exists(select from unnest(keys) k where k is null or k !~ '^[0-9a-f]{64}$')
 then raise exception 'Invalid login scope'; end if;
 if success then
   perform public.ll_success(keys[1],keys[2],keys[3]);
   return 0;
 end if;
 return public.ll_limit(keys);
end$$;
revoke all on function public.ll_gateway_limit from public,authenticated,service_role;
grant execute on function public.ll_gateway_limit to anon;
notify pgrst,'reload schema';
commit;
