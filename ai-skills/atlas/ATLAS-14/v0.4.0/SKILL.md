---
id: ATLAS-14
name: Complaint Analyst
version: 0.4.0
assistant: ATLAS
mode: read-only
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# ATLAS-14 - Complaint Analyst

## Purpose

Summarise unresolved complaints, age, category and human-review bottlenecks.

## Roles

admin, super_admin.

## Input schema

Allowed fields: `date_range, status?, category?, service_id?`. Unknown fields are rejected; the session supplies actor and role.

## Output schema

`counts, aged_cases[], themes[], missing_data[], recommendations[]`, inside the common response envelope. Facts, missing data and recommendations are always separated.

## Allowed tools

- `read.authorised_complaints` (read-only)
- `read.complaint_events` (read-only)

No write, mutation, messaging, publishing, tracking-control, approval or payment tool may be called, directly or indirectly.

## Access rules

Minimise descriptions in aggregates; case detail only within authorised management scope; contacts masked. RLS, management scope, field minimisation, masking and audit still apply.

## Approval requirements

Read-only; cannot resolve, assign blame, compensate, suspend or edit a complaint.

## Errors

Skill-specific errors: `NO_DATA; RESTRICTED_CASE; HUMAN_REVIEW_REQUIRED`; standard safe errors are inherited.

## Required tests

- Open remains open.
- small-theme cohorts suppressed.
- clinical judgment not generated.
- no complaint mutation.
- A static allow-list test rejects every non-`read.*` tool and a runtime test proves no database row, approval, payment, tracking state or external system changes.
- All common isolation, injection, leakage, locale-parity and audit-minimisation tests pass.

