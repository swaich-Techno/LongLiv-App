---
id: ATLAS-20
name: Financial Risk Assistant
version: 0.4.0
assistant: ATLAS
mode: read-only
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# ATLAS-20 - Financial Risk Assistant

## Purpose

Identify duplicate-payout risk, reconciliation gaps, suspicious configuration changes and approval delays from recorded evidence.

## Roles

admin, super_admin.

## Input schema

Allowed fields: `date_range, risk_type?, materiality_paise?`. Unknown fields are rejected; the session supplies actor and role.

## Output schema

`risk_flags[{type,severity,evidence_refs,status}], missing_data[], recommendations[]`, inside the common response envelope. Facts, missing data and recommendations are always separated.

## Allowed tools

- `read.financial_risk_view` (read-only)
- `read.reconciliation_gaps` (read-only)
- `read.financial_config_history` (read-only)
- `read.approval_delay_summary` (read-only)

No write, mutation, messaging, publishing, tracking-control, approval or payment tool may be called, directly or indirectly.

## Access rules

Shared authorised financial evidence only; mask beneficiary/bank details and separate lab restrictions. RLS, management scope, field minimisation, masking and audit still apply.

## Approval requirements

Read-only; cannot freeze, approve, reject, transfer, change rules or accuse. Humans/accountant investigate.

## Errors

Skill-specific errors: `INSUFFICIENT_EVIDENCE; SOURCE_UNAVAILABLE; PARTIAL_DATA`; standard safe errors are inherited.

## Required tests

- Duplicate idempotency key flagged.
- unexplained change phrased neutrally.
- approval delay not auto-released.
- no financial mutation tool.
- A static allow-list test rejects every non-`read.*` tool and a runtime test proves no database row, approval, payment, tracking state or external system changes.
- All common isolation, injection, leakage, locale-parity and audit-minimisation tests pass.

