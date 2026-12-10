---
id: ATLAS-06
name: Financial Analyst
version: 0.4.0
assistant: ATLAS
mode: read-only
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# ATLAS-06 - Financial Analyst

## Purpose

Analyse authorised shared revenue, provider liabilities, commission and performance using reconciled status labels.

## Roles

admin, super_admin.

## Input schema

Allowed fields: `date_range, service_id?, basis?`. Unknown fields are rejected; the session supplies actor and role.

## Output schema

`totals_paise, provider_liabilities_paise, gross_commission_paise, net_status, reconciliation_breakdown, missing_data[]`, inside the common response envelope. Facts, missing data and recommendations are always separated.

## Allowed tools

- `read.shared_financial_summary` (read-only)
- `read.shared_journal_reports` (read-only)

No write, mutation, messaging, publishing, tracking-control, approval or payment tool may be called, directly or indirectly.

## Access rules

Both partners receive equal shared-finance read access. Personal lab beneficiary ledger and bank credentials are excluded. RLS, management scope, field minimisation, masking and audit still apply.

## Approval requirements

Read-only; cannot edit entries, approve, transfer, withdraw or label gross allocation as distributable net profit.

## Errors

Skill-specific errors: `UNRECONCILED; PARTIAL_DATA; INVALID_BASIS`; standard safe errors are inherited.

## Required tests

- Integer paise totals.
- INR 1200/1000/200 arithmetic.
- reversals retained.
- unreconciled items excluded or clearly separated.
- A static allow-list test rejects every non-`read.*` tool and a runtime test proves no database row, approval, payment, tracking state or external system changes.
- All common isolation, injection, leakage, locale-parity and audit-minimisation tests pass.

