# LongLiv Assist 1.1 · Staging acceptance report

Testing took place on 14 December 2026 UTC. Use synthetic data only. The staged build is ready for hands-on simulation. Real collection and transfers remain disabled.

## Hosted results

| Check | Evidence and result |
|---|---|
| Vercel | Deployment dpl_HQE7dRBmsA9TWZY6w466mJskE4SE returned READY. The [public entry](https://longliv-assist-v11.vercel.app/) and [partner entry](https://longliv-assist-v11.vercel.app/management) both served working login screens and authenticated dashboards. No login 503 was observed in these checks. |
| Supabase | Eight distinct successful logins, two clients, four pending providers in different categories and two distinct partner identities. All initial business and settlement balances zero. [Inventory and archive details](MIGRATION.md). |
| Web | Chromium exercised Client, Day Care, Admin and Super Admin. Screenshots include the provider profile, partner finance, UPI calendar, assistants and Punjabi entry. Management versions and balances were absent from public responses. A client configuration request failed. |
| Assistants | 35 distinct permitted skill calls returned answers on the hosted API. Checks screened for missing values and address markers. The test does not certify every possible answer. These are deterministic selectors over authorized data. |
| Sessions | Each API test checked access denial after logout. Two existing v1.0 identities still saw the old booking and could not read v1.1. A valid direct Auth session for Client Test 02 could read neither ll11_read nor the application API. |
| Source | TypeScript passed. All four Node tests passed for agreement integrity, skill contracts, signature verification and currency reconciliation. |
| Payment safety | Both named profiles were unconfigured. The interface displayed the inactive collection notice. No real ID, payable QR, bank confirmation or transfer was used. |

## Native Android verification

GitHub Actions [built the pair](https://github.com/swaich-Techno/LongLiv-App/actions/runs/49200748651) from 5e230c7b6116d36fea28dbac389ddd22f8af20ee. Both target the staging API and report 1.1, version code 110. Android SDK tools verified v2 signatures, manifest labels, launch activities and ZIP integrity. Both use the same debug certificate, SHA-256 6905c2c63a8909d1c395b32448cda468345cad176c9e06f19bdf9a72d09d11fb.

| Application | Package ID | File SHA-256 |
|---|---|---|
| LongLiv Assist | in.longliv.v1.assist.stage11 | 5bb333cf5be2a8debecac6a0635a82edeee5bfa697e1a999dea3d5b92925a8d8 |
| LL Management | in.longliv.v1.management.stage11 | cbaf7f24557751eeae77d191179df79ca35c90a6beef71e29d669dc0d72ebbd9 |

On one [Android 15 Pixel 6 emulator](https://github.com/swaich-Techno/LongLiv-App/actions/runs/49201193158), both packages installed and both launcher activities resolved. UI automation launched the signed pair, signed in as Client Test 01 and Admin Test, checked Bookings and Log out, then signed out. An [independent app drawer check](https://github.com/swaich-Techno/LongLiv-App/actions/runs/49201908481) found both full labels at different screen positions. The screenshot shows the white cross and gold shield. Android shortens the visible names to fit this grid. The other signed-in screenshots in the evidence are from the hosted web application. Protected native screens were not captured.

Earlier v1.0 variants already used separate package IDs. Different debug certificates across earlier builds make an incompatible update of a previously installed package plausible. The original device installer error was unavailable, so the cause on that phone is unconfirmed. Both new application IDs have a stage11 suffix. AndroidX Startup authorities use the respective package ID, with no shared FileProvider. No older installation or data was removed. Before issuing future updates, arrange a persistent protected staging signer. A different debug signer cannot replace this build in place.

## Database regression on the isolated Cloud copy

These checks ran in one rolled-back PostgreSQL transaction. The disposable copy used synthetic Auth sessions and omitted the hosted cron registration. No hosted booking or financial activity was added for these tests. The generator in connected/tests/regression11.py combines practical.sql with the earlier guards, scope, refund and joint approval suites. For this fixture every event shares the transaction timestamp, so the history test uses physical insertion order to break ties. This is not a concurrent load test.

- All four services ran through a test offer, agreement, simulation-only approval, availability, shift, requested booking, acceptance, simulated collection, work, review, confirmation, payout signal and joint release. The test reused a synthetic provider sequentially. On staging each category has its own pending provider.
- Each ₹1,000 fee produced ₹1,200 collected, ₹1,000 paid and ₹100 gross per partner. Across four runs, ₹4,800 collected, ₹4,000 paid, ₹800 gross and ₹400 allocated per partner. The collector's ₹400 simulated settlement required the second partner and brought the outstanding amount to zero. A ₹100 laboratory test credited ₹20 separately to Harkirat and remained hidden from the ordinary Admin.
- IST midnight, week rollover, month change, New Year, leap day, one-day override and return to rotation passed. A pending override had no effect. Client changes, single-person approval and enabling a pilot were rejected. A non-routable database marker tested immutability and unique references. An expired order rejected submission. No payment app was opened.
- Tests covered immutable quotes, duplicate payout, repeated settlement and closing, rescheduling, cancellation, rejection, pending refund work block and joint refund. Expenses, adjustments, beneficiary changes, distributions and withdrawals rejected self-approval and retained the original amount.
- Tested RLS flags and grants, second-client isolation, contact field redaction, location consent termination and off-shift denial, suspension, protected partner accounts and missing gateway approval. The counter allowed five attempts, blocked the sixth by account or IP and expired after the 15-minute window.

## Limits before wider use

- **Authentication**. Supabase Auth still accepts direct password grants separately from the LongLiv limiter. Its password-verification hook was previously unavailable on the current plan. The direct session test used one valid login. The rate-limit checks ran in isolated SQL. The five-attempt rule cannot be guaranteed at the upstream identity service. Do not rely on the app gate for Auth account protection. Management MFA is not enforced in this demonstration. Keep the handover private, use separate people for independent review and rotate credentials before any wider trial.
- **Money**. Simulation only. The manual order and evidence screens are dormant. Do not enter bank details. Pilot activation requires further engineering review including bank reconciliation, resolved disputes, confirmed external settlements, reversal procedures, legal review and independent approvals. A pending settlement may need an additional cancellation workflow if the balance changes. See the [rotation](UPI.md) and [settlement](SETTLEMENTS.md) guides.
- **Coverage**. No physical phone, continuous GPS or revoked-permission device run, real mailbox, live bank, push delivery, full real-time synchronization or exhaustive security assessment was performed for this release. Mobile login was exercised for two roles. Web login covered all four roles. Hosted financial writes were deliberately avoided. Punjabi coverage is partial, particularly for finance, assistant answers and errors. Existing provider agreement drafts need legal review.
- **Operations**. The original staging site remains separate. The project uses existing infrastructure and free features. No paid service was activated. GitHub artifact retention is limited. Keep the signed pair together and protect the separate account file.
