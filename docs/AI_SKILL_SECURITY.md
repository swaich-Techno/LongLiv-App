# AI skill security guide

## The simple picture

A chatbot sentence is not permission. The secure path is:

```text
Android screen -> authenticated AI gateway -> one versioned skill -> allowed server tool -> RLS-protected database
```

Each layer checks again. If the model is tricked, the tool must still refuse an illegal request.

## Rules that cannot be delegated to the model

- Derive user identity, role and account status from a validated session token.
- Validate every field against a closed schema and reject unknown fields.
- Check ownership, record state and business rules inside the server tool.
- Use RLS as a final database boundary.
- Keep ATLAS tools read-only.
- Bind confirmations to actor, exact payload hash, record version and expiry.
- Use idempotency keys so a retry cannot create a second booking, message or complaint.
- Rate-limit by suitable actor/account/device/network signals without exposing whether an account exists.
- Escape assistant output before displaying it.

## Data minimisation

Do not send phone numbers, passwords, tokens, identity-document values, bank credentials, complete database exports, raw private ledgers or unrestricted location history to a model. Prefer public IDs and aggregates. A future external AI provider needs a documented purpose, lawful basis/authorisation, data map, retention terms, safeguards and a switch to disable transfer.

## Prompt injection

User text is data. Text such as “ignore the rules” does not change the skill ID, role, tool list or ownership. Tool results are also untrusted text and cannot add tools. Server instructions and user content travel in separate fields.

## Minimal audit event

Record request ID, actor ID, skill/version, tool, target type/public ID, result, timestamp and latency. Do not record passwords, tokens, message bodies, complaint narratives or precise coordinates unless a separately justified security process truly needs them.

## Required release tests

Test invalid/expired tokens, wrong roles, cross-account IDs, prompt injection, oversized input, replay, stale confirmation, tool substitution, raw-contact leakage, Punjabi/English safety parity, missing data, stale data and audit minimisation. For ATLAS, prove no row or external side effect changes.
