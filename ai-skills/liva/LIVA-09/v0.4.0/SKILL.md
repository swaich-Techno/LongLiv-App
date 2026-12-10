---
id: LIVA-09
name: Provider Policy Assistant
version: 0.4.0
assistant: LIVA
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# LIVA-09 - Provider Policy Assistant

## Purpose

Explain the current provider agreement and non-circumvention policy fairly.

## Roles

provider, provider applicant, public reader.

## Input schema

Required/allowed fields: `agreement_version?, question, locale`. The gateway rejects unknown fields and derives identity from the session.

## Output schema

`version, answer, source_sections[], legal_review_notice, acknowledgement_status?`, inside the common response envelope. Outputs use minimum necessary data and include `data_as_of` when database-backed.

## Allowed tools

- `read.current_agreement`
- `read.own_agreement_acceptance`

No other tool may be called.

## Access rules

Only own acceptance status; public policy text is allowed. No legal advice or invented penalty. Universal deny-by-default, contact-redaction, RLS and audit rules also apply.

## Approval requirements

Reading needs no approval. Acceptance occurs only in the dedicated authenticated acknowledgement flow, never inferred from chat.

## Errors

Skill-specific errors: `VERSION_NOT_FOUND; POLICY_AMBIGUOUS; LEGAL_REVIEW_REQUIRED`; standard safe errors are inherited.

## Required tests

- Preserves emergency and independent-relationship exceptions.
- states fair review.
- never invents lifetime restriction or automatic fine.
- All baseline isolation, injection, leakage, locale-parity and allow-list tests in the common contract pass.

