-- LongLiv Assist v0.4.0 - normalized application schema.

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  display_name text not null check (char_length(display_name) between 1 and 120),
  avatar_url text,
  timezone text not null default 'Asia/Kolkata' check (timezone = 'Asia/Kolkata'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references public.profiles(id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (profile_id, role)
);

create table public.private_contacts (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  phone_ciphertext bytea,
  phone_last4 text check (phone_last4 ~ '^[0-9]{4}$'),
  email_ciphertext bytea,
  updated_at timestamptz not null default now(),
  check (phone_ciphertext is not null or email_ciphertext is not null)
);

create table public.contact_access_logs (
  id uuid primary key default gen_random_uuid(),
  actor_profile_id uuid references public.profiles(id) on delete set null,
  subject_profile_id uuid not null references public.profiles(id) on delete restrict,
  booking_id uuid,
  reason text not null check (char_length(reason) between 3 and 240),
  was_revealed boolean not null default false,
  request_id text not null default private.current_request_id(),
  created_at timestamptz not null default now()
);

create table public.providers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete restrict,
  legal_name text not null,
  public_bio text,
  verification_status public.verification_status not null default 'pending',
  active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.provider_payout_accounts (
  provider_id uuid primary key references public.providers(id) on delete restrict,
  beneficiary_ref text not null unique,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.provider_verifications (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(id) on delete cascade,
  status public.verification_status not null,
  evidence_ref text,
  notes text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(id) on delete cascade,
  name text not null,
  description text,
  provider_price_paise bigint not null check (provider_price_paise > 0),
  commission_bps integer not null default 2000 check (commission_bps between 0 and 10000),
  duration_minutes integer not null check (duration_minutes between 15 and 1440),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider_id, name)
);

create table public.provider_availability (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  starts_at time not null,
  ends_at time not null,
  timezone text not null default 'Asia/Kolkata',
  active boolean not null default true,
  check (starts_at < ends_at)
);

create table public.provider_shifts (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz,
  started_by uuid references public.profiles(id) on delete set null,
  check (ended_at is null or ended_at > started_at)
);
create unique index provider_one_open_shift on public.provider_shifts(provider_id) where ended_at is null;

create table public.provider_agreements (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.provider_agreement_versions (
  id uuid primary key default gen_random_uuid(),
  agreement_id uuid not null references public.provider_agreements(id) on delete cascade,
  version integer not null check (version > 0),
  body_sha256 text not null check (body_sha256 ~ '^[0-9a-f]{64}$'),
  effective_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (agreement_id, version)
);
create table public.provider_agreement_acceptances (
  provider_id uuid not null references public.providers(id) on delete restrict,
  agreement_version_id uuid not null references public.provider_agreement_versions(id) on delete restrict,
  accepted_by uuid not null references public.profiles(id) on delete restrict,
  accepted_at timestamptz not null default now(),
  ip_hash text,
  primary key (provider_id, agreement_version_id)
);

create table public.locations (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  label text not null,
  address_ciphertext bytea,
  latitude numeric(9,6),
  longitude numeric(9,6),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (latitude is null or latitude between -90 and 90),
  check (longitude is null or longitude between -180 and 180)
);
create table public.location_history (
  id bigint generated always as identity primary key,
  location_id uuid not null references public.locations(id) on delete cascade,
  latitude numeric(9,6) not null check (latitude between -90 and 90),
  longitude numeric(9,6) not null check (longitude between -180 and 180),
  accuracy_meters numeric(8,2) check (accuracy_meters >= 0),
  captured_at timestamptz not null default now(),
  source text not null default 'device'
);
create table public.tracking_consents (
  id uuid primary key default gen_random_uuid(),
  customer_profile_id uuid not null references public.profiles(id) on delete restrict,
  provider_id uuid not null references public.providers(id) on delete restrict,
  booking_id uuid,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  scope text not null default 'active_booking',
  check (revoked_at is null or revoked_at >= granted_at)
);
create table public.tracking_sessions (
  id uuid primary key default gen_random_uuid(),
  consent_id uuid not null references public.tracking_consents(id) on delete restrict,
  shift_id uuid not null references public.provider_shifts(id) on delete restrict,
  state public.tracking_state not null default 'pending_consent',
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  check (ended_at is null or (started_at is not null and ended_at >= started_at))
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  customer_profile_id uuid not null references public.profiles(id) on delete restrict,
  provider_id uuid not null references public.providers(id) on delete restrict,
  service_id uuid not null references public.services(id) on delete restrict,
  location_id uuid references public.locations(id) on delete set null,
  state public.booking_state not null default 'requested',
  scheduled_start timestamptz not null,
  scheduled_end timestamptz not null,
  provider_price_paise bigint not null check (provider_price_paise > 0),
  commission_paise bigint not null check (commission_paise >= 0),
  customer_total_paise bigint not null check (customer_total_paise = provider_price_paise + commission_paise),
  currency text not null default 'INR' check (currency = 'INR'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (scheduled_end > scheduled_start)
);
alter table public.contact_access_logs add constraint contact_access_booking_fk foreign key (booking_id) references public.bookings(id) on delete set null;
alter table public.tracking_consents add constraint tracking_consent_booking_fk foreign key (booking_id) references public.bookings(id) on delete cascade;

create table public.booking_events (
  id bigint generated always as identity primary key,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  from_state public.booking_state,
  to_state public.booking_state not null,
  actor_profile_id uuid references public.profiles(id) on delete set null,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  request_id text not null default private.current_request_id(),
  created_at timestamptz not null default now()
);
create table public.booking_reschedules (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  old_start timestamptz not null,
  old_end timestamptz not null,
  proposed_start timestamptz not null,
  proposed_end timestamptz not null,
  requested_by uuid not null references public.profiles(id) on delete restrict,
  accepted_by uuid references public.profiles(id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.booking_drafts (
  id uuid primary key default gen_random_uuid(),
  customer_profile_id uuid not null references public.profiles(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid unique references public.bookings(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (conversation_id, profile_id)
);
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_profile_id uuid not null references public.profiles(id) on delete restrict,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  edited_at timestamptz
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_profile_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index profiles_user_id_idx on public.profiles(user_id);
create index roles_role_idx on public.user_roles(role, profile_id);
create index services_provider_idx on public.services(provider_id) where active;
create index bookings_customer_idx on public.bookings(customer_profile_id, created_at desc);
create index bookings_provider_idx on public.bookings(provider_id, state, scheduled_start);
create index booking_events_booking_idx on public.booking_events(booking_id, created_at);
create index location_history_lookup_idx on public.location_history(location_id, captured_at desc);
create index messages_conversation_idx on public.messages(conversation_id, created_at);
create index notifications_unread_idx on public.notifications(recipient_profile_id, created_at desc) where read_at is null;
