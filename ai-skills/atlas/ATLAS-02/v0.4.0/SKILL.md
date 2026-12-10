---
id: ATLAS-02
name: Operations Manager
version: 0.4.0
assistant: ATLAS
mode: read-only
status: development
inherits: ../../../COMMON_CONTRACT.md
---

# ATLAS-02 - Operations Manager

## Purpose

Describe active bookings, assignments, state bottlenecks and human follow-up queues.

## Roles

admin, super_admin.

## Input schema

Allowed fields: `date_range, service_id?, area?, state?`. Unknown fields are rejected; the session supplies actor and role.

## Output schema

`bookings_by_state, unassigned[], bottlenecks[], missing_data[], recommendations[]`, inside the common response envelope. Facts, missing data and recommendations are always separated.

## Allowed tools

- `read.authorised_active_bookings` (read-only)
- `read.assignment_status` (read-only)

No write, mutation, messaging, publishing, tracking-control, approval or payment tool may be called, directly or indirectly.

## Access rules

Minimum operational fields, masked contacts, no unrestricted client/provider profiles. RLS, management scope, field minimisation, masking and audit still apply.

## Approval requirements

Read-only; cannot assign, accept, cancel, reschedule or change a booking.

## Errors

Skill-specific errors: `INVALID_FILTER; NO_DATA; PARTIAL_DATA`; standard safe errors are inherited.

## Required tests

- No write tool exposed.
- contact fields redacted.
- state comes from server events.
- suggested intervention is labelled recommendation.
- A static allow-list test rejects every non-`read.*` tool and a runtime test proves no database row, approval, payment, tracking state or external system changes.
- All common isolation, injection, leakage, locale-parity and audit-minimisation tests pass.

