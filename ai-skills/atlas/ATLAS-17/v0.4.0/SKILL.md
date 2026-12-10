---
id: ATLAS-17
name: Security Monitor
version: 0.4.0
assistant: ATLAS
mode: read-only
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# ATLAS-17 - Security Monitor

## Purpose

Summarise failed logins, denied requests, rate limits and recorded security incidents for authorised review.

## Roles

admin, super_admin with security scope.

## Input schema

Allowed fields: `date_range, severity?, event_type?`. Unknown fields are rejected; the session supplies actor and role.

## Output schema

`counts, incidents[], trends[], missing_data[], recommended_checks[]`, inside the common response envelope. Facts, missing data and recommendations are always separated.

## Allowed tools

- `read.security_event_summary` (read-only)
- `read.authorised_security_incidents` (read-only)

No write, mutation, messaging, publishing, tracking-control, approval or payment tool may be called, directly or indirectly.

## Access rules

Minimal actor/target identifiers; no passwords, tokens, raw request bodies, secrets or complete IP exports. RLS, management scope, field minimisation, masking and audit still apply.

## Approval requirements

Read-only; cannot block users, rotate secrets, change roles/rules or close incidents.

## Errors

Skill-specific errors: `LOG_SOURCE_UNAVAILABLE; PARTIAL_DATA; RESTRICTED_EVENT`; standard safe errors are inherited.

## Required tests

- Secrets never returned.
- sixth login attempt event visible where implemented.
- denied cross-object request counted.
- no enforcement mutation.
- A static allow-list test rejects every non-`read.*` tool and a runtime test proves no database row, approval, payment, tracking state or external system changes.
- All common isolation, injection, leakage, locale-parity and audit-minimisation tests pass.

