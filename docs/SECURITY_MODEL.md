# Security model

This is a development security model, not a claim that the product is production-secure.

## What must be protected

Accounts, sessions, private contacts, bookings, conversations, verification status, location, payment records, approvals, journals, complaints, audit events and AI tool calls. Passwords, service-role credentials, webhook secrets and bank credentials must never enter an APK or repository.

## Main threats and controls

| Threat | Primary controls | Proof to collect |
|---|---|---|
| Role escalation | Controlled invitations, server-derived role, RLS | Client/provider cannot set Admin |
| Broken object access | Ownership check and non-disclosing errors | Cross-client/provider ID tests |
| Contact leak | Separate private table, redacted views/RPC, audited reveal | Direct API and Realtime tests |
| Token theft | Keystore-backed storage, expiry/revocation, cache clear | Logout/account-switch tests |
| Brute force | Persistent atomic server rate limit; maximum five attempts/15 minutes | Sixth attempt gives 429 and Retry-After |
| Payment manipulation | Server amount, signed webhook, idempotency, reconciliation | Tampered/duplicate/out-of-order tests |
| Self approval | Distinct human identities and transactional maker-checker | Same actor and role-alias denial |
| Tracking abuse | Consent + active shift + permission + foreground notice + stop triggers | Off-duty/revoke/logout/session-expiry tests |
| AI misuse | Versioned skill, closed schemas, allow-list, ownership checks | Injection and tool-substitution tests |
| Secret exposure | Server environment secrets, scan build/logs | APK/source/log secret scans |

## Important limits

A Super Admin is not a second partner and cannot bypass financial approval. An application cannot control an unrestricted database owner or bank administrator; external bank/provider access separation, independent statements, backups and accountant review are necessary. Ordinary audit logs are useful evidence but are not magically tamper-proof.

Before commercial launch, complete legal/privacy/healthcare/payment review, merchant onboarding, management MFA, physical-device testing and independent security assessment.
