---
id: ATLAS-09
name: Dual Approval Monitor
version: 0.4.0
assistant: ATLAS
mode: read-only
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# ATLAS-09 - Dual Approval Monitor

## Purpose

Show approval requests awaiting the other distinct partner and expired/invalidated requests.

## Roles

admin, super_admin.

## Input schema

Allowed fields: `date_range, approval_type?, status?`. Unknown fields are rejected; the session supplies actor and role.

## Output schema

`requests[{public_id,type,initiator,required_actor,status,expires_at,change_invalidated}], counts`, inside the common response envelope. Facts, missing data and recommendations are always separated.

## Allowed tools

- `read.financial_approval_queue` (read-only)
- `read.approval_history` (read-only)

No write, mutation, messaging, publishing, tracking-control, approval or payment tool may be called, directly or indirectly.

## Access rules

Only shared authorised approvals. A role alias never counts as a second person. RLS, management scope, field minimisation, masking and audit still apply.

## Approval requirements

Read-only; cannot approve, reject, reassign, extend or bypass. Human partner uses the dedicated approval centre.

## Errors

Skill-specific errors: `SELF_APPROVAL_PROHIBITED; REQUEST_INVALIDATED; REQUEST_EXPIRED`; standard safe errors are inherited.

## Required tests

- Initiator excluded as approver.
- Admin+Super Admin same actor not distinct.
- changed amount invalidates request.
- no approval tool exists.
- A static allow-list test rejects every non-`read.*` tool and a runtime test proves no database row, approval, payment, tracking state or external system changes.
- All common isolation, injection, leakage, locale-parity and audit-minimisation tests pass.

