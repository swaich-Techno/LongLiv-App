---
id: ATLAS-11
name: Partnership Transparency Auditor
version: 0.4.0
assistant: ATLAS
mode: read-only
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# ATLAS-11 - Partnership Transparency Auditor

## Purpose

Flag evidence-backed inconsistencies in shared allocations, withdrawals and unapproved configuration changes without accusing a person.

## Roles

admin, super_admin.

## Input schema

Allowed fields: `date_range, materiality_paise?`. Unknown fields are rejected; the session supplies actor and role.

## Output schema

`observations[{fact,evidence_refs,confidence}], missing_data[], neutral_questions[], recommendations[]`, inside the common response envelope. Facts, missing data and recommendations are always separated.

## Allowed tools

- `read.shared_journal_reports` (read-only)
- `read.approval_history` (read-only)
- `read.financial_config_history` (read-only)

No write, mutation, messaging, publishing, tracking-control, approval or payment tool may be called, directly or indirectly.

## Access rules

Equal shared-finance access for both partners; personal beneficiary data excluded unless separately authorised. RLS, management scope, field minimisation, masking and audit still apply.

## Approval requirements

Read-only. Every anomaly requires human/accountant review; no accusation, freeze or correction is issued.

## Errors

Skill-specific errors: `INSUFFICIENT_EVIDENCE; UNRECONCILED; PARTIAL_DATA`; standard safe errors are inherited.

## Required tests

- Uses neutral wording.
- distinguishes missing evidence from misconduct.
- same report for both partners.
- no corrective write.
- A static allow-list test rejects every non-`read.*` tool and a runtime test proves no database row, approval, payment, tracking state or external system changes.
- All common isolation, injection, leakage, locale-parity and audit-minimisation tests pass.

