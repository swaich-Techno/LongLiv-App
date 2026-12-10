-- Run after migrations with: psql -v ON_ERROR_STOP=1 -f supabase/tests/database_spec.sql
begin;

do $$
declare missing_rls integer; missing_force integer;
begin
  select count(*) into missing_rls from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relkind='r' and not c.relrowsecurity;
  select count(*) into missing_force from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relkind='r' and not c.relforcerowsecurity;
  if missing_rls<>0 or missing_force<>0 then raise exception 'RLS incomplete: enabled %, forced %',missing_rls,missing_force; end if;
end $$;

insert into public.profiles(id,display_name) values
 ('90000000-0000-4000-8000-000000000001','SQL Test Provider'),
 ('90000000-0000-4000-8000-000000000002','SQL Test Maker')
on conflict(id) do nothing;
insert into public.providers(id,profile_id,legal_name,verification_status,active)
values('91000000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000001','SQL Test Provider','approved',true)
on conflict(id) do nothing;
insert into public.services(id,provider_id,name,provider_price_paise,commission_bps,duration_minutes)
values('92000000-0000-4000-8000-000000000001','91000000-0000-4000-8000-000000000001','SQL Test Service',100000,2000,60)
on conflict(id) do nothing;

do $$ declare q record; begin
  select * into q from public.quote_service('92000000-0000-4000-8000-000000000001');
  if q.provider_price_paise<>100000 or q.commission_paise<>20000 or q.customer_total_paise<>120000 then
    raise exception '20 percent quote invariant failed: %',to_jsonb(q);
  end if;
end $$;

do $$ begin
  begin
    insert into public.services(provider_id,name,provider_price_paise,commission_bps,duration_minutes)
    values('91000000-0000-4000-8000-000000000001','Bad Rate',100000,1900,60);
    raise exception 'non-20-percent service unexpectedly accepted';
  exception when check_violation then null; end;
end $$;

insert into public.financial_approvals(id,action_type,subject_type,subject_id,frozen_amount_paise,frozen_beneficiary_ref,maker_profile_id)
values('93000000-0000-4000-8000-000000000001','provider_payout','test','93000000-0000-4000-8000-000000000099',100000,'sim_frozen','90000000-0000-4000-8000-000000000002');

do $$ declare blocked boolean:=false; begin
  begin
    update public.financial_approvals set frozen_amount_paise=100001 where id='93000000-0000-4000-8000-000000000001';
  exception when raise_exception then blocked:=true; end;
  if not blocked then raise exception 'frozen approval amount unexpectedly changed'; end if;
  blocked:=false;
  begin
    update public.financial_approvals set checker_profile_id=maker_profile_id where id='93000000-0000-4000-8000-000000000001';
  exception when check_violation then blocked:=true; end;
  if not blocked then raise exception 'self approval unexpectedly accepted'; end if;
end $$;

do $$
declare insecure integer;
begin
  select count(*) into insecure from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname in ('public','private') and p.prosecdef
    and not exists(select 1 from unnest(coalesce(p.proconfig,array[]::text[])) cfg where cfg in ('search_path=','search_path=""'));
  if insecure<>0 then raise exception '% security-definer functions lack empty search_path',insecure; end if;
end $$;

rollback;
