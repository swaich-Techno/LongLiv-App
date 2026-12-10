# Privacy and retention

This development policy applies to synthetic staging data. A qualified Indian privacy/legal review is required before real operations.

## Plain rule

Collect the smallest amount needed for a named purpose, let only the right role use it, keep it only as long as justified, and delete or de-identify it safely.

| Data | Purpose | Normal access | Development retention direction |
|---|---|---|---|
| Profile/public provider fields | Account and matching | Owner; limited public fields | Account life plus approved legal period |
| Private contact | Authentication/support/safety | Owner; restricted audited support | Minimise; delete after account/legal needs |
| Verification checklist status | Eligibility | Own provider; authorised management | Required compliance period; no document copies/numbers |
| Booking/events | Service and disputes | Participants; authorised management | Defined contract/tax/dispute period |
| Detailed location | Active operations/safety | Provider; authorised operations | Maximum seven days initially, then routine deletion |
| Messages/complaints | Service/support | Members; authorised reviewers | Published period based on dispute/legal need |
| Financial journal | Accounting/reconciliation | Authorised partners/accounting | Statutory/accounting period; append/reverse, not silent delete |
| AI metadata | Security and reliability | Restricted operators | Short period; no prompt body by default |

## User controls

Explain purpose, viewers, retention and stop/withdraw controls before tracking. Provide accepted provider agreement version. Support lawful access/correction/deletion requests, while explaining records that must be retained for accounting, disputes or law. A legal hold must be documented, scoped and ended when no longer needed.

## Engineering controls

Use UTC timestamps, purpose-based access, RLS, encrypted transport, protected backups, environment separation and deletion jobs with auditable counts. Clear private device cache at logout/account switch. Never seed real people in staging. Backups and analytics need the same deletion and access policy, not an exemption.
