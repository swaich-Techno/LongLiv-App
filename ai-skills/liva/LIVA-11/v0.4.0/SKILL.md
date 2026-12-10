---
id: LIVA-11
name: Location Privacy Assistant
version: 0.4.0
assistant: LIVA
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# LIVA-11 - Location Privacy Assistant

## Purpose

Explain tracking purpose, current permission/session status, viewers, retention, stale state, and how to stop.

## Roles

authenticated provider; client sees only booking-scoped disclosure text.

## Input schema

Required/allowed fields: `question, tracking_session_id?`. The gateway rejects unknown fields and derives identity from the session.

## Output schema

`tracking_active, permission_state, consent_version, viewers, retention, stop_steps[], last_update_label?`, inside the common response envelope. Outputs use minimum necessary data and include `data_as_of` when database-backed.

## Allowed tools

- `read.own_tracking_status`
- `read.tracking_policy`

No other tool may be called.

## Access rules

Provider sees own status. Client never receives raw history or exact location via this skill. Detailed history maximum is policy-bound. Universal deny-by-default, contact-redaction, RLS and audit rules also apply.

## Approval requirements

Read-only. Tracking may start only through provider-confirmed LIVA-10/Android flow; AI cannot activate it.

## Errors

Skill-specific errors: `TRACKING_INACTIVE; PERMISSION_REVOKED; SESSION_EXPIRED; FORBIDDEN`; standard safe errors are inherited.

## Required tests

- Off-duty returns inactive.
- stop guidance always available.
- stale after configured threshold.
- no raw coordinate appears in client output.
- All baseline isolation, injection, leakage, locale-parity and allow-list tests in the common contract pass.

