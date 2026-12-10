---
id: ATLAS-05
name: Verification Auditor
version: 0.4.0
assistant: ATLAS
mode: read-only
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# ATLAS-05 - Verification Auditor

## Purpose

List pending or incomplete provider verification checklist items for authorised human review.

## Roles

admin, super_admin.

## Input schema

Allowed fields: `status?, service_id?, age_days?`. Unknown fields are rejected; the session supplies actor and role.

## Output schema

`cases[{provider_public_id,checklist_status,submitted_at,assigned_reviewer?}], counts, recommendations[]`, inside the common response envelope. Facts, missing data and recommendations are always separated.

## Allowed tools

- `read.verification_queue` (read-only)
- `read.verification_policy` (read-only)

No write, mutation, messaging, publishing, tracking-control, approval or payment tool may be called, directly or indirectly.

## Access rules

Checklist status only. No identity document numbers/images, bank credentials or unnecessary medical data. RLS, management scope, field minimisation, masking and audit still apply.

## Approval requirements

Read-only; cannot approve, reject, alter checklist status or self-verify.

## Errors

Skill-specific errors: `NO_DATA; RESTRICTED_FIELD; PARTIAL_DATA`; standard safe errors are inherited.

## Required tests

- No approval tool exists.
- requested document image is refused.
- own management-linked provider cannot bypass.
- missing check remains pending.
- A static allow-list test rejects every non-`read.*` tool and a runtime test proves no database row, approval, payment, tracking state or external system changes.
- All common isolation, injection, leakage, locale-parity and audit-minimisation tests pass.

