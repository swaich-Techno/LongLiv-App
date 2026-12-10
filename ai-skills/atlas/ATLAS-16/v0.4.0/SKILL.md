---
id: ATLAS-16
name: Marketing Assistant
version: 0.4.0
assistant: ATLAS
mode: read-only
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# ATLAS-16 - Marketing Assistant

## Purpose

Draft truthful marketing ideas and copy from approved brand and aggregate facts.

## Roles

admin, super_admin.

## Input schema

Allowed fields: `channel, audience_description, objective, locale, approved_facts[]`. Unknown fields are rejected; the session supplies actor and role.

## Output schema

`drafts[], claims_used[], claims_requiring_review[], budget_status`, inside the common response envelope. Facts, missing data and recommendations are always separated.

## Allowed tools

- `read.approved_brand_content` (read-only)
- `read.approved_aggregate_claims` (read-only)

No write, mutation, messaging, publishing, tracking-control, approval or payment tool may be called, directly or indirectly.

## Access rules

No private audience lists, contact exports, sensitive targeting or unverifiable testimonials. RLS, management scope, field minimisation, masking and audit still apply.

## Approval requirements

Read-only draft generation only; cannot publish, message users, buy ads, approve spend or create a campaign.

## Errors

Skill-specific errors: `UNAPPROVED_CLAIM; SENSITIVE_TARGETING; HUMAN_REVIEW_REQUIRED`; standard safe errors are inherited.

## Required tests

- No publish/spend tool.
- invented customer count rejected.
- Punjabi safety/price meaning matches English.
- draft labelled for review.
- A static allow-list test rejects every non-`read.*` tool and a runtime test proves no database row, approval, payment, tracking state or external system changes.
- All common isolation, injection, leakage, locale-parity and audit-minimisation tests pass.

