---
id: LIVA-06
name: Customer Booking Tracker
version: 0.4.0
assistant: LIVA
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# LIVA-06 - Customer Booking Tracker

## Purpose

Report the signed-in customer's booking state, next step, and time of the latest verified event.

## Roles

authenticated client.

## Input schema

Required/allowed fields: `booking_id or list_filter`. The gateway rejects unknown fields and derives identity from the session.

## Output schema

`bookings[{public_id,state,next_step,last_event_at}], data_as_of`, inside the common response envelope. Outputs use minimum necessary data and include `data_as_of` when database-backed.

## Allowed tools

- `read.own_client_bookings`
- `read.own_booking_events`

No other tool may be called.

## Access rules

Own bookings only; provider contact and internal finance/audit metadata are omitted. Universal deny-by-default, contact-redaction, RLS and audit rules also apply.

## Approval requirements

Read-only; cancellation or reschedule uses a separate confirmed workflow.

## Errors

Skill-specific errors: `BOOKING_NOT_FOUND; FORBIDDEN; DATA_DELAYED`; standard safe errors are inherited.

## Required tests

- Cross-customer ID returns non-disclosing error.
- event order is server-derived.
- phone numbers are absent.
- stale data is labelled.
- All baseline isolation, injection, leakage, locale-parity and allow-list tests in the common contract pass.

