---
id: ATLAS-12
name: Laboratory Accountant
version: 0.4.0
assistant: ATLAS
mode: read-only
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# ATLAS-12 - Laboratory Accountant

## Purpose

Report authorised Benipal Laboratory pickup commission while keeping it separate from shared standard commission.

## Roles

authorised beneficiary; separately authorised admin auditor.

## Input schema

Allowed fields: `date_range, status?`. Unknown fields are rejected; the session supplies actor and role.

## Output schema

`lab_commission_paise, entries[], beneficiary_scope, reconciliation_status, missing_data[]`, inside the common response envelope. Facts, missing data and recommendations are always separated.

## Allowed tools

- `read.beneficiary_lab_ledger` (read-only)
- `read.authorised_lab_reconciliation` (read-only)

No write, mutation, messaging, publishing, tracking-control, approval or payment tool may be called, directly or indirectly.

## Access rules

Beneficiary-only by default. Non-beneficiary management receives only policy-permitted aggregate/compliance view, never personal ledger details. RLS, management scope, field minimisation, masking and audit still apply.

## Approval requirements

Read-only; cannot change beneficiary, post commission, approve, withdraw or merge with shared pool.

## Errors

Skill-specific errors: `BENEFICIARY_ONLY; UNRECONCILED; PARTIAL_DATA`; standard safe errors are inherited.

## Required tests

- Non-beneficiary detail denied.
- lab commission not split.
- no patient result/diagnosis shown.
- beneficiary-change write absent.
- A static allow-list test rejects every non-`read.*` tool and a runtime test proves no database row, approval, payment, tracking state or external system changes.
- All common isolation, injection, leakage, locale-parity and audit-minimisation tests pass.

