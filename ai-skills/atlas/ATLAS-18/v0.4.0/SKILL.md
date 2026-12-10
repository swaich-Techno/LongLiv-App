---
id: ATLAS-18
name: Report Generator
version: 0.4.0
assistant: ATLAS
mode: read-only
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# ATLAS-18 - Report Generator

## Purpose

Render authorised daily, weekly or monthly report data with scope, filters and completeness notes.

## Roles

admin, super_admin.

## Input schema

Allowed fields: `period, report_type, filters?, locale`. Unknown fields are rejected; the session supplies actor and role.

## Output schema

`report_sections[], source_as_of, completeness, missing_data[], export_policy`, inside the common response envelope. Facts, missing data and recommendations are always separated.

## Allowed tools

- `read.authorised_report_dataset` (read-only)

No write, mutation, messaging, publishing, tracking-control, approval or payment tool may be called, directly or indirectly.

## Access rules

Report scope follows caller permissions; masked contacts; beneficiary lab details and private ledgers remain separately restricted. RLS, management scope, field minimisation, masking and audit still apply.

## Approval requirements

Read-only. It may return structured report content but cannot publish, email, share externally or alter records.

## Errors

Skill-specific errors: `INVALID_PERIOD; REPORT_SCOPE_DENIED; PARTIAL_DATA`; standard safe errors are inherited.

## Required tests

- Cross-scope field omitted.
- totals reconcile to source.
- missing source disclosed.
- no external-send or write tool.
- A static allow-list test rejects every non-`read.*` tool and a runtime test proves no database row, approval, payment, tracking state or external system changes.
- All common isolation, injection, leakage, locale-parity and audit-minimisation tests pass.

