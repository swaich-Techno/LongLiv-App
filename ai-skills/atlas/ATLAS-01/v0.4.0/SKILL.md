---
id: ATLAS-01
name: Executive Briefing
version: 0.4.0
assistant: ATLAS
mode: read-only
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# ATLAS-01 - Executive Briefing

## Purpose

Summarise actual daily business records without manufacturing metrics.

## Roles

admin, super_admin.

## Input schema

Allowed fields: `date, timezone?, filters?`. Unknown fields are rejected; the session supplies actor and role.

## Output schema

`facts[{metric,value,source_as_of}], missing_data[], recommendations[]`, inside the common response envelope. Facts, missing data and recommendations are always separated.

## Allowed tools

- `read.ops_daily_summary` (read-only)
- `read.finance_shared_summary` (read-only)
- `read.complaint_summary` (read-only)

No write, mutation, messaging, publishing, tracking-control, approval or payment tool may be called, directly or indirectly.

## Access rules

Shared authorised business data only; beneficiary-only and private-contact fields stay excluded. RLS, management scope, field minimisation, masking and audit still apply.

## Approval requirements

No operational approval or write is possible. Recommendations are advisory.

## Errors

Skill-specific errors: `NO_DATA; PARTIAL_DATA; STALE_DATA`; standard safe errors are inherited.

## Required tests

- Empty day stays empty.
- facts link to source timestamps.
- no synthetic revenue.
- partner roles see the same shared-finance facts.
- A static allow-list test rejects every non-`read.*` tool and a runtime test proves no database row, approval, payment, tracking state or external system changes.
- All common isolation, injection, leakage, locale-parity and audit-minimisation tests pass.

