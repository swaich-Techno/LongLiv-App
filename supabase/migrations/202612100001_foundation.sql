-- LongLiv Assist v0.4.0 - PostgreSQL foundation.
-- All timestamps are timestamptz (stored in UTC). Clients display them in
-- Asia/Kolkata. All money columns use integer paise; floating point is banned.

create extension if not exists pgcrypto;

do $$ begin
  create type public.app_role as enum ('customer','provider','partner','admin','auditor');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.verification_status as enum ('pending','approved','rejected','suspended');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.booking_state as enum ('requested','accepted','paid','working','review','confirmed','released','cancelled');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.approval_state as enum ('pending','approved','rejected','executed','cancelled');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.payment_state as enum ('created','authorized','captured','failed','refunded','cancelled');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.payout_state as enum ('pending_approval','approved','processing','paid','failed','cancelled');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.tracking_state as enum ('pending_consent','active','paused','ended','revoked');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.ledger_direction as enum ('debit','credit');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.webhook_state as enum ('received','processed','ignored','failed');
exception when duplicate_object then null; end $$;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function private.current_user_id()
returns uuid language sql stable set search_path = '' as $$
  select auth.uid()
$$;

create or replace function private.current_request_id()
returns text language sql stable set search_path = '' as $$
  select coalesce(nullif(nullif(current_setting('request.headers', true),'')::jsonb ->> 'x-request-id',''), gen_random_uuid()::text)
$$;

create or replace function private.jsonb_without_sensitive(input jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(input, '{}'::jsonb) - array[
    'phone','phone_e164','phone_ciphertext','email','email_ciphertext','address','address_ciphertext',
    'token','secret','password','authorization','idempotency_key','beneficiary_ref','payout_beneficiary_ref','frozen_beneficiary_ref'
  ]
$$;
