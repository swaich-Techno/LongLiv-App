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
    check (status <> 'approved' or (effective_at is not null and recorded_by is not null))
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

alter table longliv_v12.firebase_links enable row level security;
alter table longliv_v12.service_zone_versions enable row level security;
alter table longliv_v12.service_localities enable row level security;
revoke all on all tables in schema longliv_v12 from public, anon, authenticated;
commit;
