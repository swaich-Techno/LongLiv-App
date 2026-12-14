set local search_path=ll111,pg_catalog;
insert into profiles(id,name,active)
select p.id,p.name,p.active from ll11.profiles p join auth.users u using(id)
where u.raw_app_meta_data->>'prototype_v11' in ('client1','client2','care','physio','driver','taxi','admin','super')
 and u.email_confirmed_at is not null and u.email like 'll11-%@longliv.test';
insert into user_roles select r.* from ll11.user_roles r join profiles p using(id);
insert into providers(id,service,fee,experience,radius,daily)
 select p.id,s.id,p.fee,p.experience,p.radius,p.daily from ll11.providers p join profiles using(id)
 join ll11.services src on src.id=p.service join services s on s.title=src.title;
do $$begin
if (select count(*) from profiles where active)<>8 or (select count(*) from user_roles where partner is not null)<>2
or (select count(distinct service) from providers where not verified)<>4 then raise exception 'Unexpected roster';end if;
end$$;
