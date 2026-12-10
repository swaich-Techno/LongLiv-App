---
id: ATLAS-07
name: Payment Reconciliation Auditor
version: 0.4.0
assistant: ATLAS
mode: read-only
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# ATLAS-07 - Payment Reconciliation Auditor

## Purpose

Compare internal orders/events with authorised provider settlement records and flag mismatches.

## Roles

admin, super_admin.

## Input schema

Allowed fields: `date_range, provider_kind?, status?`. Unknown fields are rejected; the session supplies actor and role.

## Output schema

`matched[], unmatched_internal[], unmatched_external[], duplicates[], data_as_of, recommendations[]`, inside the common response envelope. Facts, missing data and recommendations are always separated.

## Allowed tools

- `read.payment_reconciliation` (read-only)
- `read.settlement_references` (read-only)

No write, mutation, messaging, publishing, tracking-control, approval or payment tool may be called, directly or indirectly.

## Access rules

Authorised shared finance only; masked payment references and no credentials/raw webhook secrets. RLS, management scope, field minimisation, masking and audit still apply.

## Approval requirements

Read-only; cannot mark reconciled, replay webhooks, refund, settle or alter ledger records.

## Errors

Skill-specific errors: `SOURCE_UNAVAILABLE; DUPLICATE_EVENT; AMOUNT_MISMATCH; PARTIAL_DATA`; standard safe errors are inherited.

## Required tests

- Duplicate webhook does not duplicate amount.
- mismatched amount flagged.
- unavailable provider source shown as missing data.
- no reconciliation mutation.
- A static allow-list test rejects every non-`read.*` tool and a runtime test proves no database row, approval, payment, tracking state or external system changes.
- All common isolation, injection, leakage, locale-parity and audit-minimisation tests pass.

