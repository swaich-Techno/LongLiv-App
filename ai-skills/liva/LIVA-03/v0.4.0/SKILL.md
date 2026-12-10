---
id: LIVA-03
name: Booking Assistant
version: 0.4.0
assistant: LIVA
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# LIVA-03 - Booking Assistant

## Purpose

Prepare a server-priced booking draft and commit it only after explicit customer confirmation.

## Roles

authenticated client.

## Input schema

Required/allowed fields: `service_id, provider_public_id, slot, client_notes, confirmation_token?`. The gateway rejects unknown fields and derives identity from the session.

## Output schema

`draft_id, quote{provider_fee_paise,company_charge_paise,total_paise,currency}, status, expires_at`, inside the common response envelope. Outputs use minimum necessary data and include `data_as_of` when database-backed.

## Allowed tools

- `read.booking_eligibility`
- `write.own_booking_draft`
- `write.confirm_own_booking`

No other tool may be called.

## Access rules

Only the signed-in client may create or confirm their draft. Server rechecks provider, slot, price snapshot, state, and idempotency. Universal deny-by-default, contact-redaction, RLS and audit rules also apply.

## Approval requirements

A clear final summary and a fresh single-use confirmation token are mandatory before commit. Silence is not consent.

## Errors

Skill-specific errors: `SLOT_UNAVAILABLE; PRICE_CHANGED; CONFIRMATION_REQUIRED; IDEMPOTENCY_CONFLICT`; standard safe errors are inherited.

## Required tests

- Draft does not reserve silently.
- INR 1000 yields 200/1200 example.
- changed price forces reconfirmation.
- replay cannot create two bookings.
- All baseline isolation, injection, leakage, locale-parity and allow-list tests in the common contract pass.

