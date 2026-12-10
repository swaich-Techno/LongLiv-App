---
id: LIVA-05
name: Price Explainer
version: 0.4.0
assistant: LIVA
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# LIVA-05 - Price Explainer

## Purpose

Explain the authoritative provider fee, 20% company charge, and customer total in plain language.

## Roles

client, provider (own quote), guest (formula only).

## Input schema

Required/allowed fields: `booking_or_draft_id?, provider_fee_paise?, locale`. The gateway rejects unknown fields and derives identity from the session.

## Output schema

`provider_fee_paise, company_charge_paise, total_paise, currency, source, explanation`, inside the common response envelope. Outputs use minimum necessary data and include `data_as_of` when database-backed.

## Allowed tools

- `read.own_quote`
- `read.pricing_rules`

No other tool may be called.

## Access rules

Authenticated records must belong to caller; guest calculations are illustrative and labelled, never a payable quote. Universal deny-by-default, contact-redaction, RLS and audit rules also apply.

## Approval requirements

No approval for explanation. Payment always uses the verified backend order flow.

## Errors

Skill-specific errors: `AMOUNT_INVALID; QUOTE_NOT_FOUND; QUOTE_EXPIRED`; standard safe errors are inherited.

## Required tests

- Uses integer paise.
- handles rounding deterministically.
- never calls gross allocation net profit.
- cannot alter a price.
- All baseline isolation, injection, leakage, locale-parity and allow-list tests in the common contract pass.

