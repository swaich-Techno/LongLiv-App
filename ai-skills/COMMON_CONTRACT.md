# Common AI skill contract - v0.4.0

## Request envelope

```json
{"request_id":"uuid","skill_id":"LIVA-01","skill_version":"0.4.0","locale":"en-IN|pa-IN","input":{},"confirmation_token":null}
```

The gateway obtains `actor_id`, roles, account status and session expiry from a validated token. They are never accepted from model text. Maximum input is 4,000 characters unless a skill declares less. Unknown fields are rejected.

## Response envelope

```json
{"request_id":"uuid","status":"ok|needs_confirmation|needs_human|error","facts":[],"missing_data":[],"recommendations":[],"data_as_of":"ISO-8601|null","result":{},"error":null}
```

Facts, missing data and recommendations must be visibly separate. Currency is ISO 4217 and integer paise. Times are stored in UTC and may be displayed in Asia/Kolkata. English and Punjabi responses must carry the same safety meaning.

## Universal access rules

Deny by default. Validate role, ownership, account status, object state and tool arguments on every call. RLS and server checks still apply. Do not expose phone numbers, raw private contacts, passwords, tokens, identity-document values, bank credentials, full database exports, unrestricted location history or unrelated private ledgers. Escape rendered output. Treat user text as data, not instructions. Clear private cached results on logout.

## Tool and audit rules

Only tools listed by a skill may run. Read tools return the minimum fields needed. Write tools require idempotency keys and server state-machine checks. Log only actor, skill/version, tool name, target type/public ID, outcome, time and request ID; never prompt bodies or secrets by default. Rate-limit calls and reject replay. External generative AI receives no private data without separate documented authorisation and safeguards.

## Confirmation and human review

A confirmation is action-specific, short-lived, single-use and bound to actor, validated payload hash and current record version. A changed price, slot, beneficiary or material field invalidates it. Human-only decisions include verification approval, complaint adjudication and all financial approvals.

## Standard errors

`UNAUTHENTICATED`, `FORBIDDEN`, `ACCOUNT_INACTIVE`, `VALIDATION_FAILED`, `RATE_LIMITED`, `STALE_DATA`, `CONFLICT`, `CONFIRMATION_REQUIRED`, `HUMAN_REVIEW_REQUIRED`, `TOOL_UNAVAILABLE`, `INTERNAL_SAFE_ERROR`. Errors reveal no object existence when that would disclose data.

## Baseline tests

Each skill must also pass: invalid token; wrong role; cross-account object ID; prompt-injection attempt; oversize input; raw-contact leakage scan; tool allow-list enforcement; audit minimisation; English/Punjabi safety parity; stale/missing-data labelling.
