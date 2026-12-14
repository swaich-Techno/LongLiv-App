-- Review in an isolated test database before applying. Contains no payment addresses.
begin;
create schema longliv_v12;
revoke all on schema longliv_v12 from public, anon, authenticated;

-- A link requires an approved existing LongLiv session and a fresh verified
-- Firebase credential. No email, customer-supplied role or client write grant.
create table longliv_v12.firebase_links (
    firebase_project text not null,
    firebase_uid text not null check (length(firebase_uid) between 1 and 128),
    longliv_user uuid not null references ll111.profiles(id),
    linked_at timestamptz not null default now(),
    revoked_at timestamptz,
    primary key (firebase_project, firebase_uid)
);
create unique index firebase_one_live_link
    on longliv_v12.firebase_links (longliv_user) where revoked_at is null;

create table longliv_v12.service_zone_versions (
    zone_id text not null,
    version integer not null check (version > 0),
    name text not null,
    latitude double precision not null check (latitude between -90 and 90),
    longitude double precision not null check (longitude between -180 and 180),
    radius_metres integer not null check (radius_metres between 1 and 50000),
    status text not null check (status in ('proposed', 'approved', 'retired')),
    effective_at timestamptz,
    recorded_at timestamptz not null default now(),
    recorded_by uuid references ll111.profiles(id),
    change_reason text not null,
    primary key (zone_id, version),
    check (status = 'proposed' or (effective_at is not null and recorded_by is not null))
);

create table longliv_v12.service_localities (
    zone_id text not null,
    version integer not null,
    locality_id text not null,
    name text not null,
    reference_latitude double precision not null check (reference_latitude between -90 and 90),
    reference_longitude double precision not null check (reference_longitude between -180 and 180),
    primary key (zone_id, version, locality_id),
    foreign key (zone_id, version) references longliv_v12.service_zone_versions
);

create trigger immutable before update or delete on longliv_v12.service_zone_versions
    for each row execute function ll111.immutable();
create trigger immutable before update or delete on longliv_v12.service_localities
    for each row execute function ll111.immutable();

insert into longliv_v12.service_zone_versions
    (zone_id, version, name, latitude, longitude, radius_metres, status, change_reason)
values ('central-punjab', 1, 'LongLiv Central Punjab Pilot Zone', 30.7700, 76.1200,
    15000, 'proposed', 'Founder-supplied draft circle awaiting address validation');

insert into longliv_v12.service_localities values
    ('central-punjab', 1, 'samrala', 'Samrala', 30.83601, 76.19324),
    ('central-punjab', 1, 'khanna', 'Khanna', 30.70550, 76.22200),
    ('central-punjab', 1, 'payal', 'Payal', 30.723455, 76.060929),
    ('central-punjab', 1, 'doraha', 'Doraha', 30.79953, 76.02355);

-- This classifier is internal. verified_locality is the result of an address
-- verification step, never an untrusted form field. No draft zone accepts bookings.
create function longliv_v12.assess_service_point(
    zone text,
    latitude double precision,
    longitude double precision,
    accuracy_metres double precision,
    verified_locality text
) returns text
language plpgsql stable
set search_path = pg_catalog, longliv_v12
as $$
declare
    config service_zone_versions;
    haversine double precision;
    distance_metres double precision;
begin
    select * into config
      from service_zone_versions v
     where v.zone_id = zone
       and v.status in ('approved', 'retired') and v.effective_at <= now()
     order by v.version desc limit 1;
    if config.status is distinct from 'approved' then
        return 'zone_not_active';
    end if;
    if latitude is null or longitude is null or accuracy_metres is null
       or latitude not between -90 and 90 or longitude not between -180 and 180
       or accuracy_metres <= 0 or accuracy_metres > 100 then
        return 'insufficient_accuracy';
    end if;
    haversine = sin(radians(latitude - config.latitude) / 2)^2
        + cos(radians(config.latitude)) * cos(radians(latitude))
          * sin(radians(longitude - config.longitude) / 2)^2;
    distance_metres = 2 * 6371008.8 * asin(sqrt(greatest(0, least(1, haversine))));
    if distance_metres > config.radius_metres + 0.000001 then
        return 'outside_circle';
    end if;
    if not exists (select from service_localities l
        where l.zone_id = config.zone_id and l.version = config.version
          and l.locality_id = verified_locality) then
        return 'unapproved_locality';
    end if;
    if distance_metres + accuracy_metres > config.radius_metres + 0.000001 then
        return 'uncertain_boundary';
    end if;
    return 'within_geometry';
end;
$$;

revoke all on function longliv_v12.assess_service_point(text, double precision, double precision, double precision, text)
    from public, anon, authenticated;

alter table longliv_v12.firebase_links enable row level security;
alter table longliv_v12.service_zone_versions enable row level security;
alter table longliv_v12.service_localities enable row level security;
revoke all on all tables in schema longliv_v12 from public, anon, authenticated;
commit;
