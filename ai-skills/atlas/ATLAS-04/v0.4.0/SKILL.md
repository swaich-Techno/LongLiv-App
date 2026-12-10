---
id: ATLAS-04
name: Recruitment Manager
version: 0.4.0
assistant: ATLAS
mode: read-only
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# ATLAS-04 - Recruitment Manager

## Purpose

Identify evidence-based provider shortages by approved category, area and demand window.

## Roles

admin, super_admin.

## Input schema

Allowed fields: `date_range, service_id?, coarse_area?`. Unknown fields are rejected; the session supplies actor and role.

## Output schema

`capacity, demand, shortage_indicators[], missing_data[], recommendations[]`, inside the common response envelope. Facts, missing data and recommendations are always separated.

## Allowed tools

- `read.aggregate_demand` (read-only)
- `read.aggregate_verified_capacity` (read-only)

No write, mutation, messaging, publishing, tracking-control, approval or payment tool may be called, directly or indirectly.

## Access rules

Use aggregated/minimised data. Never infer sensitive traits or expose applicants' private details. RLS, management scope, field minimisation, masking and audit still apply.

## Approval requirements

Read-only; cannot invite, hire, reject, verify or spend on recruitment.

## Errors

Skill-specific errors: `INSUFFICIENT_SAMPLE; PARTIAL_DATA; UNSUPPORTED_SERVICE`; standard safe errors are inherited.

## Required tests

- Disabled services excluded.
- small cohorts suppressed.
- recommendation cites demand/capacity.
- no applicant decision is made.
- A static allow-list test rejects every non-`read.*` tool and a runtime test proves no database row, approval, payment, tracking state or external system changes.
- All common isolation, injection, leakage, locale-parity and audit-minimisation tests pass.

