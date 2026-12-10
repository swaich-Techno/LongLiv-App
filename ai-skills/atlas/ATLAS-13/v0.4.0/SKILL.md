---
id: ATLAS-13
name: Policy Compliance Assistant
version: 0.4.0
assistant: ATLAS
mode: read-only
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# ATLAS-13 - Policy Compliance Assistant

## Purpose

Report agreement versions, acceptance status and documented incidents for fair human review.

## Roles

admin, super_admin.

## Input schema

Allowed fields: `agreement_version?, status?, date_range?`. Unknown fields are rejected; the session supplies actor and role.

## Output schema

`acceptance_counts, outstanding[], incidents[], missing_data[], review_queue[]`, inside the common response envelope. Facts, missing data and recommendations are always separated.

## Allowed tools

- `read.agreement_acceptance_status` (read-only)
- `read.documented_policy_incidents` (read-only)

No write, mutation, messaging, publishing, tracking-control, approval or payment tool may be called, directly or indirectly.

## Access rules

Use provider public ID and minimum incident facts. No private contacts or unsupported surveillance inference. RLS, management scope, field minimisation, masking and audit still apply.

## Approval requirements

Read-only; cannot accept for a provider, decide violation, suspend, fine or terminate.

## Errors

Skill-specific errors: `VERSION_NOT_FOUND; INSUFFICIENT_EVIDENCE; HUMAN_REVIEW_REQUIRED`; standard safe errors are inherited.

## Required tests

- Material change shows re-acknowledgement required.
- allegation is not labelled violation.
- emergency exception preserved.
- no discipline action.
- A static allow-list test rejects every non-`read.*` tool and a runtime test proves no database row, approval, payment, tracking state or external system changes.
- All common isolation, injection, leakage, locale-parity and audit-minimisation tests pass.

