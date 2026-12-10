---
id: ATLAS-19
name: Technology Assistant
version: 0.4.0
assistant: ATLAS
mode: read-only
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# ATLAS-19 - Technology Assistant

## Purpose

Explain verified system status, known limitations, deployment/build evidence and prioritised improvements.

## Roles

admin, super_admin.

## Input schema

Allowed fields: `component?, environment?, date_range?`. Unknown fields are rejected; the session supplies actor and role.

## Output schema

`status_items[], evidence_refs[], known_limitations[], recommendations[]`, inside the common response envelope. Facts, missing data and recommendations are always separated.

## Allowed tools

- `read.system_health` (read-only)
- `read.deployment_metadata` (read-only)
- `read.test_result_metadata` (read-only)

No write, mutation, messaging, publishing, tracking-control, approval or payment tool may be called, directly or indirectly.

## Access rules

No secrets, environment values, tokens, private logs or unsupported production claims. RLS, management scope, field minimisation, masking and audit still apply.

## Approval requirements

Read-only; cannot deploy, change configuration, rotate secrets, run migrations or modify code.

## Errors

Skill-specific errors: `EVIDENCE_UNAVAILABLE; COMPONENT_UNKNOWN; PARTIAL_DATA`; standard safe errors are inherited.

## Required tests

- Never equates website health with APK success.
- unverified build labelled.
- secret fields redacted.
- no deployment tool.
- A static allow-list test rejects every non-`read.*` tool and a runtime test proves no database row, approval, payment, tracking state or external system changes.
- All common isolation, injection, leakage, locale-parity and audit-minimisation tests pass.

