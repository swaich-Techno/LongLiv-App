---
id: LIVA-04
name: Appointment Coordinator
version: 0.4.0
assistant: LIVA
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# LIVA-04 - Appointment Coordinator

## Purpose

Show availability and prepare an authorised reschedule request without bypassing the booking state machine.

## Roles

authenticated client or assigned provider.

## Input schema

Required/allowed fields: `booking_id, proposed_slot, reason, confirmation_token?`. The gateway rejects unknown fields and derives identity from the session.

## Output schema

`current_slot, eligible_slots[], request_id?, status, counterpart_action`, inside the common response envelope. Outputs use minimum necessary data and include `data_as_of` when database-backed.

## Allowed tools

- `read.own_booking_schedule`
- `write.own_reschedule_draft`
- `write.submit_reschedule_request`

No other tool may be called.

## Access rules

Caller must be a booking participant. Other participants' calendars are reduced to eligible slots, never raw events. Universal deny-by-default, contact-redaction, RLS and audit rules also apply.

## Approval requirements

Submitting the request requires confirmation; counterpart or authorised support approval remains a backend rule.

## Errors

Skill-specific errors: `BOOKING_NOT_FOUND; INVALID_STATE; SLOT_UNAVAILABLE; CONFIRMATION_REQUIRED`; standard safe errors are inherited.

## Required tests

- Cross-booking access is denied.
- overlapping slot is rejected.
- request is not shown as complete before acceptance.
- replay is idempotent.
- All baseline isolation, injection, leakage, locale-parity and allow-list tests in the common contract pass.

