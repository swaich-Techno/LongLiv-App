# LongLiv Assist · Practical prototype 1.1

Everyday support.

This folder contains the isolated 1.1 staging build. The [v1.0 site](https://longliv-connected-v1.vercel.app/) remains available separately. Its parent repository also contains v0.4, which uses a different backend design. The two versions must stay separate. This build is for synthetic demonstrations only. Use no real money, personal identity records, medical data or bank credentials.

## Try it on a phone

Open [Assist](https://longliv-assist-v11.vercel.app/) for Client and Day Care or [Management](https://longliv-assist-v11.vercel.app/management) for the partner workspaces. Both APKs target the same HTTPS API. Use the eight credentials in the private handover. Keep them separate from this repository. Each sign-in selects the workspace assigned by the database.

The two web entries use different session cookies. For two people in one workspace, use separate browser profiles or sign out between roles. Logging out of Day Care ends the active shift.

## Demonstration

1. Download LongLiv_Assist_v1.1.apk and LL_Management_v1.1.apk from the private delivery or the [signed pair](https://github.com/swaich-Techno/LongLiv-App/actions/runs/49200748651). If downloading a workflow ZIP on Android, extract it first in Files. Verify the source and hashes. Open each APK to install. If your phone requires installer permission, limit it to Files and revoke it afterwards. Keep older installations and their data. If an installation fails, capture the package name and exact Android message.
2. In LongLiv Assist sign in with a provider from the handover. There is one pending test profile per service. Review the offer in Profile. For the sample flow keep ₹1,000, review the agreement and accept one language. In LL Management open Operations or Team. Review the selected profile and approve for testing. This does not verify a qualification or a document. Never submit real identity documents or a signed blank cheque. Legal review is needed before any commercial use.
3. On Day Care Overview add a future window at least two hours long. Times use the device time zone. Start the non-GPS web shift. On Android, sharing requires a separate consent and permissions step. It is optional.
4. In a separate browser or on a second phone, open Client → LIVA and choose Provider Matcher. In Overview choose a verified available provider, then a future free hour within the window. Confirm the displayed ₹1,200 total. For the same time on different phones, check time zones.
5. Day Care → Bookings → Accept. The client records the simulated payment. Day Care starts and finishes service. The client confirms completion, then can rate or complain. Use the booking thread for messages or Support for company help. Use words without numbers. Never use this prototype for emergencies.
6. In LL Management → Bookings one partner requests payout. Finance shows the immutable amount and waits for the other partner. Self-approval is rejected by PostgreSQL. The second partner signs in and approves in Finance. Review the simulated journal download and ATLAS → Report Generator. A fresh run adds another ₹1,000 payout, ₹200 gross and ₹100 per partner. The hosted 1.1 environment starts empty. Your simulation adds permanent activity. Review [collection settings](v11/UPI.md) and [settlements](v11/SETTLEMENTS.md) before testing these controls.
7. Super Admin → System → Benipal Laboratory records a synthetic blood or urine pickup. A ₹100 fee records ₹20 separately for Harkirat. No patient data is needed. The Admin cannot read that report.
8. End the shift and check Operations. On Vercel, the watch endpoint listens for the caller's own Supabase Realtime notifications and periodically refreshes. Android refreshes every eight seconds while the screen is composed. No background push guarantee.

## What each part does

| Path | Responsibility |
|---|---|
| db/001_core.sql through 009_gateway_sessions.sql | Database constraints, deny-by-default RLS, identity checks, workflows, invitations and immutable ledgers |
| web/app/api/route.ts | Next.js server API. Handles Supabase Auth, HTTP-only web cookies or Android bearer tokens, login limits, role checks and authenticated RPC calls |
| web/app/portal.tsx | Public and management UI, independent sessions, bookings and CSV report |
| web/app/skills.ts and skills/ | Deterministic, read-only record selectors and the 35 individual skill contracts |
| web/payments.ts | Future gateway contracts, raw signature and reconciliation helpers. No live endpoints |
| android/app/src/main | Shared native Compose, Keystore session storage, navigation, ViewModel and network code |
| android/app/src/assist | Public Client and Day Care panels, disclosure, permission flow and visible GPS foreground service |
| android/app/src/management | Partner-only panels, list fallback and OpenStreetMap display with attribution |
| web/public and agreements | PDFs and agreement source. Changing a document requires a new version, digest and acceptance |
| tests and web/*.mjs | Automated tests, controlled synthetic account seeding and document generation |
| v11/ and ../.github/v11/ | Isolated scope, roster, rotation, manual review gate, simulated settlements and read models |
| ../.github/workflows/practical.yml | GitHub-hosted build for this branch. The root Gradle wrapper is reused |

### Business rules

Harkirat Singh owns 50% and handles technology, branding and growth. Gurpreet Singh Benipal owns 50% and handles healthcare operations, recruitment and verification. Both have the same standard financial scope. Harkirat has technical Super Admin permissions. There is one unique seat per partner. Neither seat may self-approve. Only client and provider workspaces can be selected at registration.

Bookings last one hour. Provider prices are stored in integer paise and constrained to ₹0.10 increments so the 20% charge can split evenly. The server selects the current fee and rejects a stale quote. Payments debit simulated cash and credit escrow. Completion moves escrow to provider liability and company revenue. Approval clears liability against cash. Gross allocations are accounting entries only. Beneficiary changes are approval records with a simulated limit and no bank coordinates. Adjustments are one-direction simulation entries. The requests are immutable. Cancellation and replacement of a pending financial request require a future reversal workflow.

LIVA and ATLAS never commit actions. A future optional language model should receive only role-filtered, redacted selector outputs. Its text must have no authority to trigger tools, modify permissions, initiate tracking or settle orders.

## Hosted recovery and testing

Staging is already provisioned. See the [migration report](v11/MIGRATION.md) and [test evidence](v11/REPORT.md). The inventory in .github/v11/inspect11.py is read-only. Never run an empty-project setup, seeder or initial migration bundle against the installed project.

Vercel uses SUPABASE_URL, SUPABASE_ANON_KEY and LONGLIV_LIMIT_KEY as sensitive environment variables. A successful password grant through the rate-limited API registers the new Supabase session for up to one hour. Database access checks the original session, role, user status, expiry and this gateway approval. Sign in again after expiry. The API keeps web sessions in HTTP-only cookies and returns a bearer token to native clients. The service-role key is not needed on Vercel.

The five-attempt rule applies to the application login gateway. Direct Supabase Auth can still issue tokens independently because the password verification hook is unavailable on the current plan. Those tokens cannot access LongLiv records. The remaining risk includes direct password checks and direct Auth account functions. Do not use this setup commercially.

The v1.1 hosted checks use Node 24 and Playwright. Only the controlled Cloud checks may use the owner-only PRIVATE_DIR with users.json and the synthetic accounts. The web/practical-check.mjs API_ONLY=yes check asserts empty dashboards and tests skill access with SUPABASE_ANON_KEY. The browser check uses SHOTS for screenshots. Keep the private directory outside the checkout. The v1.0 test scripts and historical evidence remain for reference only.

GitHub Actions built both Android flavors with official Android SDK tools and Gradle. The device checks pin that build while artifacts are available. Do not retry account provisioning. Use both downloaded APKs from the same build. A later debug build may use a different signer.
