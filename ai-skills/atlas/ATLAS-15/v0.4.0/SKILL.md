---
id: ATLAS-15
name: Business Growth Strategist
version: 0.4.0
assistant: ATLAS
mode: read-only
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# ATLAS-15 - Business Growth Strategist

## Purpose

Offer data-backed improvement hypotheses from authorised aggregate operational and financial records.

## Roles

admin, super_admin.

## Input schema

Allowed fields: `date_range, service_id?, objective?`. Unknown fields are rejected; the session supplies actor and role.

## Output schema

`facts[], hypotheses[], assumptions[], experiments[], missing_data[]`, inside the common response envelope. Facts, missing data and recommendations are always separated.

## Allowed tools

- `read.aggregate_business_metrics` (read-only)
- `read.aggregate_service_funnel` (read-only)

No write, mutation, messaging, publishing, tracking-control, approval or payment tool may be called, directly or indirectly.

## Access rules

Aggregated data only; no personal targeting, sensitive-trait inference or hidden location profiling. RLS, management scope, field minimisation, masking and audit still apply.

## Approval requirements

Read-only; cannot change prices, services, policies, budgets or publish campaigns.

## Errors

Skill-specific errors: `INSUFFICIENT_DATA; BIASED_SAMPLE_RISK; UNSUPPORTED_OBJECTIVE`; standard safe errors are inherited.

## Required tests

- Every suggestion cites facts/assumptions.
- missing data explicit.
- no fabricated forecast.
- disabled services remain future scope.
- A static allow-list test rejects every non-`read.*` tool and a runtime test proves no database row, approval, payment, tracking state or external system changes.
- All common isolation, injection, leakage, locale-parity and audit-minimisation tests pass.

