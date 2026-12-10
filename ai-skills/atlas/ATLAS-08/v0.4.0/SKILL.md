---
id: ATLAS-08
name: Payout Inspector
version: 0.4.0
assistant: ATLAS
mode: read-only
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# ATLAS-08 - Payout Inspector

## Purpose

Inspect eligible, delayed, pending, failed and released provider payouts.

## Roles

admin, super_admin.

## Input schema

Allowed fields: `date_range, status?, provider_public_id?`. Unknown fields are rejected; the session supplies actor and role.

## Output schema

`payouts[{public_id,amount_paise,status,eligibility,initiator,approver?,age}], counts, risks[]`, inside the common response envelope. Facts, missing data and recommendations are always separated.

## Allowed tools

- `read.authorised_payouts` (read-only)
- `read.payout_eligibility_evidence` (read-only)

No write, mutation, messaging, publishing, tracking-control, approval or payment tool may be called, directly or indirectly.

## Access rules

Shared authorised payout data with masked beneficiary details; no bank credentials. RLS, management scope, field minimisation, masking and audit still apply.

## Approval requirements

Read-only; cannot request, approve, reject, retry or release a payout.

## Errors

Skill-specific errors: `NOT_ELIGIBLE; SETTLEMENT_UNVERIFIED; PARTIAL_DATA`; standard safe errors are inherited.

## Required tests

- Self-approval state flagged.
- paid-twice risk flagged.
- simulated status labelled.
- no payout mutation tool exists.
- A static allow-list test rejects every non-`read.*` tool and a runtime test proves no database row, approval, payment, tracking state or external system changes.
- All common isolation, injection, leakage, locale-parity and audit-minimisation tests pass.

