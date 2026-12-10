---
id: LIVA-10
name: Shift and Availability Assistant
version: 0.4.0
assistant: LIVA
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# LIVA-10 - Shift and Availability Assistant

## Purpose

Explain and perform permitted own availability or shift actions with tracking controls visible.

## Roles

authenticated verified provider.

## Input schema

Required/allowed fields: `action, availability_window?, shift_id?, confirmation_token?`. The gateway rejects unknown fields and derives identity from the session.

## Output schema

`current_status, proposed_change, tracking_effect, result_status`, inside the common response envelope. Outputs use minimum necessary data and include `data_as_of` when database-backed.

## Allowed tools

- `read.own_shift`
- `read.own_availability`
- `write.own_availability`
- `write.start_own_shift`
- `write.end_own_shift`

No other tool may be called.

## Access rules

Own provider only; requires verified/eligible account. Starting a shift does not bypass OS permission or consent. Universal deny-by-default, contact-redaction, RLS and audit rules also apply.

## Approval requirements

Start/end shift and material availability changes require explicit confirmation. Remote manager or AI activation is forbidden.

## Errors

Skill-specific errors: `NOT_VERIFIED; CONSENT_REQUIRED; PERMISSION_REQUIRED; INVALID_TRANSITION`; standard safe errors are inherited.

## Required tests

- Cannot start another provider's shift.
- start without consent is denied.
- end shift stops tracking.
- offline result is never reported complete.
- All baseline isolation, injection, leakage, locale-parity and allow-list tests in the common contract pass.

