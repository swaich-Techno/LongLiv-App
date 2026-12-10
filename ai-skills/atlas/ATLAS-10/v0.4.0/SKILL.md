---
id: ATLAS-10
name: Expense Controller
version: 0.4.0
assistant: ATLAS
mode: read-only
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# ATLAS-10 - Expense Controller

## Purpose

Summarise submitted, pending, approved and rejected business expenses and supporting-reference status.

## Roles

admin, super_admin.

## Input schema

Allowed fields: `date_range, category?, status?`. Unknown fields are rejected; the session supplies actor and role.

## Output schema

`expenses[], totals_paise_by_status, missing_receipts[], recommendations[]`, inside the common response envelope. Facts, missing data and recommendations are always separated.

## Allowed tools

- `read.shared_expenses` (read-only)
- `read.expense_approval_history` (read-only)

No write, mutation, messaging, publishing, tracking-control, approval or payment tool may be called, directly or indirectly.

## Access rules

Shared business expense data only; minimise receipt metadata and mask private contact/bank details. RLS, management scope, field minimisation, masking and audit still apply.

## Approval requirements

Read-only; cannot submit, edit, approve, reject, reverse or deduct a personal expense.

## Errors

Skill-specific errors: `MISSING_REFERENCE; PARTIAL_DATA; INVALID_CATEGORY`; standard safe errors are inherited.

## Required tests

- Pending excluded from approved total.
- unilateral expense flagged.
- reversal preserved.
- no mutation tool exists.
- A static allow-list test rejects every non-`read.*` tool and a runtime test proves no database row, approval, payment, tracking state or external system changes.
- All common isolation, injection, leakage, locale-parity and audit-minimisation tests pass.

