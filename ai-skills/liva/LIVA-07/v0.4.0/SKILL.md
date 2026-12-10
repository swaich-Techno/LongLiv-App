---
id: LIVA-07
name: Provider Registration Assistant
version: 0.4.0
assistant: LIVA
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# LIVA-07 - Provider Registration Assistant

## Purpose

Guide onboarding and save only the caller's permitted profile fields.

## Roles

authenticated provider applicant.

## Input schema

Required/allowed fields: `profile_patch, service_category, experience_summary, fee_paise, working_radius_km, confirmation_token?`. The gateway rejects unknown fields and derives identity from the session.

## Output schema

`validation_errors[], draft_profile, saved_fields[], verification_required`, inside the common response envelope. Outputs use minimum necessary data and include `data_as_of` when database-backed.

## Allowed tools

- `read.own_provider_profile`
- `write.own_provider_profile`

No other tool may be called.

## Access rules

Only own editable fields. Role, verification result, bank data, identity numbers, and management fields cannot be set. Universal deny-by-default, contact-redaction, RLS and audit rules also apply.

## Approval requirements

Show diff and require confirmation before saving sensitive/category changes; such changes trigger re-verification.

## Errors

Skill-specific errors: `FIELD_NOT_EDITABLE; INVALID_CATEGORY; INVALID_FEE; CONFIRMATION_REQUIRED`; standard safe errors are inherited.

## Required tests

- Role injection is rejected.
- only four categories accepted.
- identity document values are refused.
- category change sets verification required.
- All baseline isolation, injection, leakage, locale-parity and allow-list tests in the common contract pass.

