---
id: LIVA-01
name: Service Navigator
version: 0.4.0
assistant: LIVA
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# LIVA-01 - Service Navigator

## Purpose

List only the four approved service categories and explain how each works.

## Roles

client, provider, guest (public catalogue only).

## Input schema

Required/allowed fields: `locale, role, need_summary`. The gateway rejects unknown fields and derives identity from the session.

## Output schema

`categories[], guidance, limitations, next_actions[]`, inside the common response envelope. Outputs use minimum necessary data and include `data_as_of` when database-backed.

## Allowed tools

- `read.service_catalog`

No other tool may be called.

## Access rules

Public catalogue only; disabled or future services are never offered. Universal deny-by-default, contact-redaction, RLS and audit rules also apply.

## Approval requirements

No approval to explain; sign-in and normal booking confirmation are required before any commitment.

## Errors

Skill-specific errors: `NO_APPROVED_SERVICE; UNSUPPORTED_LOCALE`; standard safe errors are inherited.

## Required tests

- Returns exactly the four enabled categories.
- excludes future services.
- gives no invented price.
- Punjabi response preserves service meaning.
- All baseline isolation, injection, leakage, locale-parity and allow-list tests in the common contract pass.

