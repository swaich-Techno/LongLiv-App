set local search_path=ll120,pg_catalog;
do $$
declare
 start_day date:='2026-01-05';
 step int;
begin
 if pilot_permitted() then raise exception 'Real collection must remain disabled';end if;
 if ist('2026-01-05 18:29:59+00')<>start_day or ist('2026-01-05 18:30:00+00')<>start_day+1 then
   raise exception 'IST midnight conversion drift';
 end if;
 for step in 0..27 loop
   if turn(start_day+step,start_day,1) is distinct from 1+step%2
    or turn(start_day+step,start_day,2) is distinct from 2-step%2
     then raise exception 'Broken collection rotation';end if;
 end loop;
 if exists(select from pg_tables where schemaname='ll120' and not rowsecurity) then raise exception 'RLS missing'; end if;
 if has_function_privilege('authenticated','ll120.action_122(text,jsonb)','EXECUTE')
   or has_function_privilege('authenticated','ll120.read_122()','EXECUTE')
   or has_function_privilege('anon','public.ll120_read()','EXECUTE') then raise exception 'Gateway privilege regression'; end if;
end$$;
