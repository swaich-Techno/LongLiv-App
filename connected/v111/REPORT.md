# LongLiv Assist 1.1.1 · Security and acceptance report

14 December 2026 UTC. This is isolated testing infrastructure. Use synthetic information and simulated payments only.

## Deployment and isolation

- Baseline d7dcabf263b86eee7412b31b3246b1597fc24083 remains on codex/longliv-v1.1. Work continued on codex/longliv-v1.1.1.
- [Public site](https://longliv-assist-v111.vercel.app/) and [partner site](https://longliv-assist-v111.vercel.app/management) share Vercel deployment dpl_AtCQJpNG62Cqtu9nqK8T2Vwu9JPK. Both returned 200 with CSP, frame restrictions, HSTS, content-type protection, referrer and permissions policies. The older v1.0 and v1.1 sites also returned 200.
- [Migration and inventory](https://github.com/swaich-Techno/LongLiv-App/actions/runs/49204535232) confirmed the dedicated Supabase project pwlusueiytnuvzmkfimt, the v1.1 seats, eight identities and no v1.1 bookings, financial journals, configured rotation versions or active shifts. One additive migration created the ll111 acceptance scope, registered a separate redirect and routed version-tagged registrations to their scope. It preserved prior business records. It reuses the eight existing Auth UUIDs with four pending test providers and a separate ledger. No new partner accounts were created. Per-scope approvals and MFA are separate. Password changes to a shared Auth identity affect earlier sites as well.
- RLS was enabled on 52 of 52 acceptance tables. Read and action functions check the active user, approved session, role and authorized scope. The notification policy checks the recipient and approved session. Public access to the base password authorization and invitation claim is disabled. Neither client contains the gateway secret.
- Both collection profiles remain unconfigured. The database refuses live pilot activation. No UPI ID, real QR code, bank confirmation, GPS point or financial event was invented for the hosted cohort.

## Hosted results

| Check | Result |
|---|---|
| Two clients, Day Care Helper, Physiotherapy, Driver with taxi, Driver only, Admin and Super Admin | All eight signed in. Role checks, unverified providers, blank collection configuration and empty dashboards passed. |
| Client, Day Care, Admin, Super Admin web workspaces | All four passed Chromium sign-in, navigation and logout. Mobile and desktop layouts were exercised. Screenshots include English and Punjabi. |
| Gateway limit | The [independent runner check](https://github.com/swaich-Techno/LongLiv-App/actions/runs/49206355968) used one reserved, unregistered test address with empty credentials. Five consecutive requests returned 401, then 429 with Retry-After of 896 seconds. The database counter tests separately verified account and IP buckets and 15-minute expiry. There was no production-user guessing or live 15-minute wait. |
| Management MFA | Both partners passed password plus time-based code. Super Admin password alone and reuse of a code were rejected. Switching the management request to the public workspace returned 403. Revocation blocked the previously working session. |
| Direct Auth | Supabase independently issued a valid synthetic Admin password session. Both the protected API and underlying read function denied access. This test used a valid password separately from the rate test. |
| LIVA and ATLAS | All 35 authorized skill calls succeeded. Output checks covered missing data, invalid numbers and contact markers. Six Node tests passed, including the RFC 6238 vector, skill translations, agreement consistency and financial helpers. TypeScript passed. |

### Residual risk

The five-attempt limit protects the LongLiv gateway. Free-tier Supabase Auth still accepts password requests independently. The upstream password verification hook remains unavailable under the existing arrangement. Account-level Auth functions therefore remain a separate exposure. The server verifies an independent authenticator factor and the database enforces that assurance on partner sessions. This does not change the AAL of a direct Supabase JWT. Previous versions retain their prior controls. Keep all versions away from commercial records. Rotate any previously exposed management token through the owner account and update the dedicated Actions secret.

Authenticator enrollment uses private per-seat setup keys. Manual activation and recovery are described in [RECOVERY.md](RECOVERY.md). A founder controlling both synthetic credentials can act as both test partners. Actual dual control requires independent people, devices and bank policies. The release provides no password-only factor recovery and uses no SMS.

## Rollback-only PostgreSQL regression

The disposable Cloud database used synthetic claims, a new acceptance schema, the earlier regression suites and additional session and tracking checks. It rolled back the entire test transaction. The cron registration was omitted locally. These results do not represent hosted money movement or a second hosted ledger of demo bookings.

- Passed RLS flag and grant checks, a second client's booking isolation, restricted lab access, redacted contact fields, protected partner seats, account suspension, denial of a password-only privileged session, expired sessions, revocation and agreement requirements.
- Passed all four approved service categories through offer, agreement, simulation approval, hours, shift, booking, acceptance, simulated payment, start, finish, completion, payout request and release. Rejection, reschedule, cancellation, a refund and work denial during pending refund passed.
- A ₹1,000 fee resulted in ₹1,200 simulated collection, ₹1,000 payout and ₹100 gross for each partner. The four runs produced ₹4,800 total collection, ₹4,000 paid out and ₹800 shared gross. A separate ₹100 laboratory pickup produced ₹20 for Harkirat Singh, excluded from shared income.
- Immutable pricing and request values, self-approval rejection, repeated payout approval and settlement denial, previous-day closing, journal matching and settlement to zero passed. Approved expenses, distributions, withdrawals, adjustments and beneficiary requests required another partner.
- Passed IST midnight, week and month rollover, year change, leap day, initial two-party setup, override approval and return to continuous rotation. Frozen orders rejected redirection. Expired references and duplicate references were rejected using non-routable test markers. Manual pilot activation remained blocked. See [UPI.md](UPI.md) and [SETTLEMENTS.md](SETTLEMENTS.md).
- Shift consent, termination, off-shift rejection, rejection from another session for the same provider and cleanup after expiration of the granting session passed. The live point becomes stale after five minutes. A loss of connectivity stops local collection on a failed authorization check. It can delay the server-side end of a shift. The orphan check runs every five minutes for expired or missing grants. The 12-hour shift cutoff remains an outer limit.

## Android release

The [GitHub compilation](https://github.com/swaich-Techno/LongLiv-App/actions/runs/49205600516) used the official Android SDK, Gradle and JDK 21 on commit 737dc303b10eb264b7988d48f3feb1e1cc7a043d. The protected Cloud signer produced signature blocks for both unsigned APKs. The [signed workflow](https://github.com/swaich-Techno/LongLiv-App/actions/runs/49206355968) applied these blocks to the exact inputs, verified the pinned signer, and published artifact 16714571971. Both downloaded files matched the handover byte for byte. The keystore remained outside Git and Actions.

| APK | Application ID | SHA-256 |
|---|---|---|
| LongLiv_Assist_v1.1.1.apk | in.longliv.v1.assist.stage111 | 87b0f2fe2247c16a216206fc4dab3947606ad6ca3781852dab4c959f2db8145c |
| LL_Management_v1.1.1.apk | in.longliv.v1.management.stage111 | 149bf2be83e18c988102a2581529c62ee1d4469c4058cd4f60762dd70e7a93ac |

Both report version code 111 and name 1.1.1. Package integrity, v2 and v3 signatures, 16 KiB library alignment, distinct startup authorities, application labels and the embedded acceptance API origin passed. The stage111 suffix allows installation beside v1.1, which had an unrelated debug signing key. Future releases must retain the same signer and app IDs.

### Emulator acceptance

The Android 15 Pixel 6 emulator installed the signed pair together and found both launcher labels at different positions. The two applications use a white cross and gold shield. UI automation signed in to LongLiv Assist with Client Test 01 and LL Management with Admin Test plus a time-based code, located the Bookings control, force-stopped and reopened each application, then verified restoration through Android Keystore and successful logout. The runner received short-lived, encrypted test inputs bound to its ephemeral certificate and the reviewed commit. The private keystore and factor seeds remained in Cloud. The CI database relay holds only sealed ciphertext. Its read window is 15 minutes. The ephemeral private key was discarded. Application screenshots in the evidence are from hosted Chromium, except the Android app drawer. Protected native screens were not captured.

## Limits and deferred checks

- Physical-device GPS fixes, continuous location, screen lock, minimization, airplane mode, stale-point display, OS permission withdrawal and notification behavior require [the phone checklist](PHONE.md). No location was simulated. Android power management can interrupt service. Do not use this build for safety-critical monitoring.
- The shared catalogue contains 497 Punjabi entries, including names and guidance for all 35 skills. The Gurmukhi agreement is retained. Localized views were exercised on the web. Native-language editorial approval and exhaustive checks of every branch remain open. Some server errors, technical terms, device controls, report exports and formatting can still be English. User content and identifiers must be preserved.
- Real banking, manual pilot confirmation, provider payments, full external reconciliation, real professional verification, real inbox delivery, background push, exhaustive realtime and load testing were outside the verified checks. No paid infrastructure or payment service was enabled. No security certification or production readiness is claimed.
