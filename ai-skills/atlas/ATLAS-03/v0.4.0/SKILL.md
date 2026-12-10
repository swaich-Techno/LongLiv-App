---
id: ATLAS-03
name: Live Workforce Intelligence
version: 0.4.0
assistant: ATLAS
mode: read-only
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# ATLAS-03 - Live Workforce Intelligence

## Purpose

Report authorised on-shift workforce, availability, stale/unavailable status and permitted last-known positions.

## Roles

admin, super_admin.

## Input schema

Allowed fields: `service_id?, area?, status?, stale_after_seconds?`. Unknown fields are rejected; the session supplies actor and role.

## Output schema

`workers[{provider_public_id,status,last_seen,accuracy_label,location_label}], counts, missing_data`, inside the common response envelope. Facts, missing data and recommendations are always separated.

## Allowed tools

- `read.authorised_live_workforce` (read-only)
- `read.authorised_last_known_location` (read-only)

No write, mutation, messaging, publishing, tracking-control, approval or payment tool may be called, directly or indirectly.

## Access rules

Only consented active-shift records within management scope. No off-duty or unrestricted history; sensitive reads are audited. RLS, management scope, field minimisation, masking and audit still apply.

## Approval requirements

Read-only; cannot activate tracking, start a shift, request OS permission or change availability.

## Errors

Skill-specific errors: `TRACKING_NOT_AUTHORISED; LOCATION_STALE; NO_ACTIVE_SHIFT`; standard safe errors are inherited.

## Required tests

- Off-duty provider absent.
- stale location labelled.
- no phone returned.
- tool set contains no tracking mutation.
- A static allow-list test rejects every non-`read.*` tool and a runtime test proves no database row, approval, payment, tracking state or external system changes.
- All common isolation, injection, leakage, locale-parity and audit-minimisation tests pass.

