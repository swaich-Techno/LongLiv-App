---
id: LIVA-14
name: Complaint Assistant
version: 0.4.0
assistant: LIVA
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# LIVA-14 - Complaint Assistant

## Purpose

Structure a complaint about an owned booking and hand it to a human review queue.

## Roles

authenticated client or provider.

## Input schema

Required/allowed fields: `booking_id, category, description, requested_outcome, confirmation_token?`. The gateway rejects unknown fields and derives identity from the session.

## Output schema

`complaint_draft, complaint_id?, status, next_steps[], emergency_notice?`, inside the common response envelope. Outputs use minimum necessary data and include `data_as_of` when database-backed.

## Allowed tools

- `read.own_booking_for_complaint`
- `write.own_complaint_draft`
- `write.submit_own_complaint`

No other tool may be called.

## Access rules

Caller must be a booking participant. Minimise health/private data and never expose the other party's contact. Universal deny-by-default, contact-redaction, RLS and audit rules also apply.

## Approval requirements

Show summary and require confirmation before submission. AI cannot decide fault, compensation, suspension, or resolution.

## Errors

Skill-specific errors: `BOOKING_NOT_FOUND; DESCRIPTION_TOO_LONG; CONFIRMATION_REQUIRED; HUMAN_REVIEW_REQUIRED`; standard safe errors are inherited.

## Required tests

- Cross-booking denied.
- complaint stays open for human review.
- diagnosis is not generated.
- duplicate submit is idempotent.
- All baseline isolation, injection, leakage, locale-parity and allow-list tests in the common contract pass.

