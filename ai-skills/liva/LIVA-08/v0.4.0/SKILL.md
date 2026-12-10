---
id: LIVA-08
name: Verification Assistant
version: 0.4.0
assistant: LIVA
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# LIVA-08 - Verification Assistant

## Purpose

Explain the physical-document checklist and show only the caller's checklist status.

## Roles

authenticated provider applicant.

## Input schema

Required/allowed fields: `provider_id?`. The gateway rejects unknown fields and derives identity from the session.

## Output schema

`items[{name,status,reviewed_at?}], overall_status, safety_warnings, next_actions[]`, inside the common response envelope. Outputs use minimum necessary data and include `data_as_of` when database-backed.

## Allowed tools

- `read.own_verification_status`
- `read.verification_policy`

No other tool may be called.

## Access rules

Provider ID is derived from session. No document image/number or other provider record is exposed. Universal deny-by-default, contact-redaction, RLS and audit rules also apply.

## Approval requirements

Read-only. Human authorised management performs verification; the assistant can never approve.

## Errors

Skill-specific errors: `FORBIDDEN; STATUS_UNAVAILABLE; HUMAN_REVIEW_REQUIRED`; standard safe errors are inherited.

## Required tests

- Self-approval attempt is refused.
- blank-cheque warning is shown.
- no document number is returned.
- pending status remains pending.
- All baseline isolation, injection, leakage, locale-parity and allow-list tests in the common contract pass.

