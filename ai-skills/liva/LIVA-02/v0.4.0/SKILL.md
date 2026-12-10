---
id: LIVA-02
name: Provider Matcher
version: 0.4.0
assistant: LIVA
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# LIVA-02 - Provider Matcher

## Purpose

Return verified, available, category-eligible providers and valid appointment slots.

## Roles

authenticated client.

## Input schema

Required/allowed fields: `client_id, service_id, requested_window, coarse_area`. The gateway rejects unknown fields and derives identity from the session.

## Output schema

`matches[{provider_public_id,slot,fee_paise,distance_kind}], data_as_of, limitations`, inside the common response envelope. Outputs use minimum necessary data and include `data_as_of` when database-backed.

## Allowed tools

- `read.eligible_provider_matches`
- `read.provider_public_profiles`

No other tool may be called.

## Access rules

Caller identity comes from the session. No phone, exact home address, other bookings, unverified provider, or unrestricted location is returned. Universal deny-by-default, contact-redaction, RLS and audit rules also apply.

## Approval requirements

Read-only. Creating a booking is delegated to LIVA-03 and always needs explicit confirmation.

## Errors

Skill-specific errors: `NO_MATCHES; STALE_AVAILABILITY; FORBIDDEN`; standard safe errors are inherited.

## Required tests

- Rejects a supplied different client_id.
- excludes unverified/conflicted providers.
- redacts contacts.
- labels straight-line distance approximate.
- All baseline isolation, injection, leakage, locale-parity and allow-list tests in the common contract pass.

