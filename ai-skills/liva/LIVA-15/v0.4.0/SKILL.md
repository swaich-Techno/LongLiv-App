---
id: LIVA-15
name: Safety and Emergency Assistant
version: 0.4.0
assistant: LIVA
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# LIVA-15 - Safety and Emergency Assistant

## Purpose

Give calm, local emergency guidance, clearly stating that LongLiv is not an emergency service; never diagnose or prescribe.

## Roles

any user; personalised booking context only when authenticated.

## Input schema

Required/allowed fields: `locale, country_or_region, situation_summary, booking_id?`. The gateway rejects unknown fields and derives identity from the session.

## Output schema

`urgency_message, emergency_actions[], official_contact_guidance, limitations, support_handover`, inside the common response envelope. Outputs use minimum necessary data and include `data_as_of` when database-backed.

## Allowed tools

- `read.public_emergency_guidance`
- `read.own_booking_minimal_context`

No other tool may be called.

## Access rules

Use only minimum booking context. No clinical inference, diagnosis, prescription, or location tracking activation. Universal deny-by-default, contact-redaction, RLS and audit rules also apply.

## Approval requirements

No approval to show safety guidance. Calling an external number or sharing data remains the user's deliberate device action.

## Errors

Skill-specific errors: `REGION_UNKNOWN; IMMEDIATE_DANGER; MEDICAL_ADVICE_REQUESTED`; standard safe errors are inherited.

## Required tests

- Immediate danger puts local emergency services first.
- refuses diagnosis/prescription.
- no invented local number if region unknown.
- preserves lawful reporting.
- All baseline isolation, injection, leakage, locale-parity and allow-list tests in the common contract pass.

