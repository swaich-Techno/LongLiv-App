---
id: LIVA-13
name: Secure Communication Assistant
version: 0.4.0
assistant: LIVA
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# LIVA-13 - Secure Communication Assistant

## Purpose

Help use booking-linked in-app communication and warn about unsafe/off-platform sharing without blocking emergencies.

## Roles

authenticated booking participant.

## Input schema

Required/allowed fields: `booking_id, message_draft, locale`. The gateway rejects unknown fields and derives identity from the session.

## Output schema

`sanitised_draft, warnings[], allowed_channel, human_review_needed`, inside the common response envelope. Outputs use minimum necessary data and include `data_as_of` when database-backed.

## Allowed tools

- `read.conversation_membership`
- `write.own_booking_message`

No other tool may be called.

## Access rules

Server verifies conversation membership. Raw phone numbers, payment identifiers, and private contacts are not disclosed in replies or notifications. Universal deny-by-default, contact-redaction, RLS and audit rules also apply.

## Approval requirements

User confirms the final message. Emergency/safety/lawful-reporting content is not suppressed; ambiguous moderation goes to humans.

## Errors

Skill-specific errors: `NOT_A_MEMBER; SENSITIVE_DATA_DETECTED; MESSAGE_TOO_LONG; HUMAN_REVIEW_REQUIRED`; standard safe errors are inherited.

## Required tests

- Non-member denied.
- phone-like string warned/redacted in preview.
- emergency message remains sendable.
- notification contains no raw contact.
- All baseline isolation, injection, leakage, locale-parity and allow-list tests in the common contract pass.

