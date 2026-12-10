---
id: LIVA-12
name: Earnings Assistant
version: 0.4.0
assistant: LIVA
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# LIVA-12 - Earnings Assistant

## Purpose

Explain the caller's own verified earnings, liabilities, payout eligibility, and payout status.

## Roles

authenticated provider.

## Input schema

Required/allowed fields: `date_range, booking_id?`. The gateway rejects unknown fields and derives identity from the session.

## Output schema

`summary{earned_paise,pending_paise,released_paise}, payouts[], data_as_of, reconciliation_status`, inside the common response envelope. Outputs use minimum necessary data and include `data_as_of` when database-backed.

## Allowed tools

- `read.own_provider_earnings`
- `read.own_payouts`

No other tool may be called.

## Access rules

Own provider ledger slice only. No company ledger, partner allocation, lab earnings, or another provider's data. Universal deny-by-default, contact-redaction, RLS and audit rules also apply.

## Approval requirements

Read-only. It cannot request, approve, or release money.

## Errors

Skill-specific errors: `FORBIDDEN; UNRECONCILED; PAYOUT_NOT_ELIGIBLE; DATA_DELAYED`; standard safe errors are inherited.

## Required tests

- Cross-provider request denied.
- simulated money labelled.
- unreconciled entry flagged.
- no partner allocations exposed.
- All baseline isolation, injection, leakage, locale-parity and allow-list tests in the common contract pass.

