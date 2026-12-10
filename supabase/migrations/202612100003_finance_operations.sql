-- LongLiv Assist v0.4.0 - payments, maker-checker finance, support and AI metadata.

create table public.payment_orders (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete restrict,
  amount_paise bigint not null check (amount_paise > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  provider_adapter text not null default 'simulation' check (provider_adapter = 'simulation'),
  state public.payment_state not null default 'created',
  idempotency_key text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.payment_events (
  id bigint generated always as identity primary key,
  payment_order_id uuid not null references public.payment_orders(id) on delete cascade,
  provider_event_id text not null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (payment_order_id, provider_event_id)
);
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  payment_order_id uuid not null references public.payment_orders(id) on delete restrict,
  external_reference text not null,
  amount_paise bigint not null check (amount_paise > 0),
  state public.payment_state not null,
  captured_at timestamptz,
  created_at timestamptz not null default now(),
  unique (payment_order_id, external_reference)
);

create table public.financial_approvals (
  id uuid primary key default gen_random_uuid(),
  action_type text not null check (action_type in ('provider_payout','expense','beneficiary_change','refund','adjustment')),
  subject_type text not null,
  subject_id uuid not null,
  frozen_amount_paise bigint check (frozen_amount_paise is null or frozen_amount_paise > 0),
  frozen_beneficiary_ref text,
  state public.approval_state not null default 'pending',
  maker_profile_id uuid not null references public.profiles(id) on delete restrict,
  checker_profile_id uuid references public.profiles(id) on delete restrict,
  maker_note text,
  checker_note text,
  created_at timestamptz not null default now(),
  checked_at timestamptz,
  executed_at timestamptz,
  check (checker_profile_id is null or checker_profile_id <> maker_profile_id)
);
create unique index one_pending_approval_per_subject on public.financial_approvals(action_type, subject_type, subject_id) where state = 'pending';

create table public.payout_requests (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(id) on delete restrict,
  booking_id uuid not null unique references public.bookings(id) on delete restrict,
  amount_paise bigint not null check (amount_paise > 0),
  beneficiary_ref text not null,
  state public.payout_state not null default 'pending_approval',
  requested_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  payout_request_id uuid not null unique references public.payout_requests(id) on delete restrict,
  approval_id uuid not null unique references public.financial_approvals(id) on delete restrict,
  provider_adapter text not null default 'simulation' check (provider_adapter = 'simulation'),
  external_reference text not null unique,
  amount_paise bigint not null check (amount_paise > 0),
  beneficiary_ref text not null,
  state public.payout_state not null,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.commission_ledger (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete restrict,
  provider_price_paise bigint not null check (provider_price_paise > 0),
  commission_bps integer not null check (commission_bps between 0 and 10000),
  commission_paise bigint not null check (commission_paise >= 0),
  customer_total_paise bigint not null,
  beneficiary_profile_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (customer_total_paise = provider_price_paise + commission_paise)
);
create table public.journals (
  id uuid primary key default gen_random_uuid(),
  reference_type text not null,
  reference_id uuid not null,
  description text not null,
  posted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (reference_type, reference_id)
);
create table public.journal_entries (
  id bigint generated always as identity primary key,
  journal_id uuid not null references public.journals(id) on delete restrict,
  account_code text not null,
  direction public.ledger_direction not null,
  amount_paise bigint not null check (amount_paise > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  created_at timestamptz not null default now()
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  description text not null,
  amount_paise bigint not null check (amount_paise > 0),
  beneficiary_ref text not null,
  incurred_at timestamptz not null,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);
create table public.expense_approvals (
  expense_id uuid primary key references public.expenses(id) on delete restrict,
  approval_id uuid not null unique references public.financial_approvals(id) on delete restrict
);
create table public.beneficiary_changes (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(id) on delete restrict,
  old_beneficiary_ref text,
  new_beneficiary_ref text not null,
  requested_by uuid not null references public.profiles(id) on delete restrict,
  approval_id uuid unique references public.financial_approvals(id) on delete restrict,
  applied_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  period_start timestamptz not null,
  period_end timestamptz not null,
  total_paise bigint not null check (total_paise >= 0),
  status text not null check (status in ('open','closed','reconciled')),
  created_at timestamptz not null default now(),
  check (period_end > period_start)
);
create table public.reconciliation_items (
  id uuid primary key default gen_random_uuid(),
  settlement_id uuid not null references public.settlements(id) on delete cascade,
  reference_type text not null,
  reference_id uuid not null,
  expected_paise bigint not null,
  actual_paise bigint not null,
  reconciled boolean generated always as (expected_paise = actual_paise) stored,
  created_at timestamptz not null default now()
);
create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id) on delete restrict,
  amount_paise bigint not null check (amount_paise > 0),
  reason text not null,
  approval_id uuid references public.financial_approvals(id) on delete restrict,
  state public.payment_state not null default 'created',
  created_at timestamptz not null default now()
);
create table public.adjustments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references public.bookings(id) on delete restrict,
  amount_paise bigint not null check (amount_paise <> 0),
  reason text not null,
  approval_id uuid references public.financial_approvals(id) on delete restrict,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);
create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  provider_event_id text not null,
  signature_valid boolean not null,
  payload_sha256 text not null,
  state public.webhook_state not null default 'received',
  attempts integer not null default 0 check (attempts >= 0),
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (provider, provider_event_id)
);

create table public.lab_pickups (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete restrict,
  lab_name text not null,
  pickup_reference text not null unique,
  status text not null check (status in ('scheduled','collected','delivered','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.lab_commissions (
  id uuid primary key default gen_random_uuid(),
  lab_pickup_id uuid not null unique references public.lab_pickups(id) on delete restrict,
  gross_commission_paise bigint not null check (gross_commission_paise > 0),
  harkirat_beneficiary_ref text not null,
  harkirat_share_paise bigint not null,
  created_at timestamptz not null default now(),
  check (harkirat_share_paise = gross_commission_paise)
);

create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete restrict,
  complainant_profile_id uuid not null references public.profiles(id) on delete restrict,
  category text not null,
  description text not null,
  status text not null default 'open' check (status in ('open','investigating','resolved','dismissed')),
  assigned_to uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete restrict,
  customer_profile_id uuid not null references public.profiles(id) on delete restrict,
  provider_id uuid not null references public.providers(id) on delete restrict,
  score smallint not null check (score between 1 and 5),
  review text,
  created_at timestamptz not null default now()
);
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_profile_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  old_data jsonb,
  new_data jsonb,
  request_id text not null default private.current_request_id(),
  created_at timestamptz not null default now()
);
create table public.security_events (
  id bigint generated always as identity primary key,
  actor_user_id uuid,
  event_type text not null,
  severity text not null check (severity in ('info','warning','critical')),
  ip_hash text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create table public.login_rate_limits (
  subject_hash text not null,
  window_started_at timestamptz not null,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  blocked_until timestamptz,
  last_attempt_at timestamptz not null default now(),
  primary key (subject_hash, window_started_at)
);

create table public.ai_models (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  model_name text not null,
  model_version text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (provider, model_name, model_version)
);
create table public.ai_prompt_versions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  version integer not null check (version > 0),
  content_sha256 text not null check (content_sha256 ~ '^[0-9a-f]{64}$'),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (name, version)
);
create table public.ai_runs (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete set null,
  model_id uuid not null references public.ai_models(id) on delete restrict,
  prompt_version_id uuid references public.ai_prompt_versions(id) on delete restrict,
  purpose text not null,
  input_sha256 text not null,
  output_sha256 text,
  safety_status text not null default 'pending',
  latency_ms integer check (latency_ms >= 0),
  created_at timestamptz not null default now()
);
create table public.ai_tool_logs (
  id bigint generated always as identity primary key,
  ai_run_id uuid not null references public.ai_runs(id) on delete cascade,
  tool_name text not null,
  arguments_redacted jsonb not null default '{}'::jsonb,
  result_redacted jsonb,
  success boolean not null,
  created_at timestamptz not null default now()
);

create index payment_events_order_idx on public.payment_events(payment_order_id, created_at);
create index approvals_pending_idx on public.financial_approvals(state, created_at) where state = 'pending';
create index payouts_provider_idx on public.payout_requests(provider_id, state, created_at);
create index journal_entries_journal_idx on public.journal_entries(journal_id);
create index audit_entity_idx on public.audit_logs(entity_type, entity_id, created_at desc);
create index security_events_time_idx on public.security_events(created_at desc);
create index login_rate_limit_block_idx on public.login_rate_limits(blocked_until) where blocked_until is not null;
create index ai_runs_profile_idx on public.ai_runs(profile_id, created_at desc);

do $$
declare table_name text;
begin
  foreach table_name in array array['profiles','providers','services','locations','booking_drafts','bookings','payment_orders','payout_requests','lab_pickups']
  loop
    execute format('create trigger %I_set_updated_at before update on public.%I for each row execute function private.set_updated_at()', table_name, table_name);
  end loop;
end $$;

