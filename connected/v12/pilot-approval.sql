-- Activate only the founder-approved staging circle. Individual service
-- addresses still require an independent match to an approved locality.
set local search_path=ll120,pg_catalog;
do $$
declare owner_seat uuid; chosen_version integer; rotation_id bigint;
begin
 select id into strict owner_seat from user_roles where role='super' and partner='Harkirat Singh';
 if (select count(*) from longliv_v12.service_zone_versions where zone_id='central-punjab')<>1
  or not exists(select from longliv_v12.service_zone_versions where zone_id='central-punjab' and version=1
    and status='proposed' and latitude=30.77 and longitude=76.12 and radius_metres=15000)
  or (select array_agg(locality_id order by locality_id) from longliv_v12.service_localities
    where zone_id='central-punjab' and version=1) is distinct from array['doraha','khanna','payal','samrala']
 then raise exception 'Review existing geography before changing staging';end if;
 insert into longliv_v12.service_zone_versions(zone_id,version,name,latitude,longitude,radius_metres,status,effective_at,recorded_by,change_reason)
 select zone_id,2,name,latitude,longitude,radius_metres,'approved',now(),owner_seat,
  'Founder-authorised simulation pilot. Each service address still requires locality review.'
 from longliv_v12.service_zone_versions where zone_id='central-punjab' and version=1
 returning version into chosen_version;
 insert into longliv_v12.service_localities(zone_id,version,locality_id,name,reference_latitude,reference_longitude)
 select zone_id,chosen_version,locality_id,name,reference_latitude,reference_longitude
 from longliv_v12.service_localities where zone_id='central-punjab' and version=1;
 insert into audit_logs(actor,op,reason) values(owner_seat,'pilot_coverage_operator_approved','Founder authorisation, staging version 2, four named localities only');

 -- A draft is not a partner's second approval. Stay in simulation with the
 -- existing live-pilot gate locked.
 if (select count(*) from partner_upi_proposals)=2 and not exists(select from rotation_versions) then
  insert into rotation_versions(holder1,holder2,upi1,upi2,start_day,first_seat,pilot,ownership_checked,reviewed,maker)
  select first_company.partner,second_company.partner,p1.upi,p2.upi,ist()+7,1,false,false,false,owner_seat
   from collection_profiles first_company join partner_upi_proposals p1 using(seat)
   cross join collection_profiles second_company join partner_upi_proposals p2 on p2.seat=second_company.seat
   where first_company.seat=1 and second_company.seat=2
  returning version into rotation_id;
  insert into audit_logs(actor,op,reason) values(owner_seat,'upi_rotation_draft_prepared','Pending independent approval and ownership checks');
 end if;
end$$;
notify pgrst,'reload schema';
