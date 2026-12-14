# LongLiv Assist · Connected prototype 1.0

Everyday support.

This folder contains the v1 project. Its parent repository also contains v0.4, which uses a different backend design. The two versions must stay separate. This build is for synthetic demonstrations only. Use no real money, personal identity records, medical data or bank credentials.

## Try it on a phone

Open [Assist](https://longliv-connected-v1.vercel.app/) for Client and Day Care or [Management](https://longliv-connected-v1.vercel.app/management) for the partner workspaces. Both APKs target the same HTTPS API. Use the four credentials in the private handover. Keep them separate from this repository. Each sign-in selects the workspace assigned by the database.

The two web entries use different session cookies. For two people in one workspace, use separate browser profiles or sign out between roles. Logging out of Day Care ends the active shift.

## Demonstration

1. The staged Day Care account already has five years of synthetic experience, a 12 km radius, a ₹1,000 hourly offer, a recorded agreement and physical checklist. To demonstrate setup with a new provider after email delivery is configured, choose Create account → Day Care, verify the email, open Profile, save the offer, read the agreement and affirm one language. Have the Admin check the six items under Operations. Record only a synthetic review. A signed blank cheque is unsafe. Have counsel review alternatives.
2. On Day Care Overview add a future window at least two hours long. Times use the device time zone. Start the non-GPS web shift. On Android, sharing requires a separate consent and permissions step. It is optional.
3. On Client → LIVA choose Provider Matcher. In Overview choose a verified available provider, then a future free hour within the window. Confirm the displayed ₹1,200 total. For the same time on different phones, check time zones.
4. Day Care → Bookings → Accept. The client records the simulated payment. Day Care starts and finishes service. The client confirms completion, then can rate or complain. Use the booking thread for messages or Support for company help. Use words without numbers. Never use this prototype for emergencies.
5. In Management → Bookings one partner requests payout. Finance shows the immutable amount and waits for the other partner. Self-approval is rejected by PostgreSQL. The second partner signs in and approves in Finance. Review the simulated journal download and ATLAS → Report Generator. A fresh run adds another ₹1,000 payout, ₹200 gross and ₹100 per partner. The supplied demonstration already contains one released booking.
6. Super Admin → System → Benipal Laboratory records a synthetic blood or urine pickup. A ₹100 fee records ₹20 separately for Harkirat. No patient data is needed. The Admin cannot read that report.
7. End the shift and check Operations. On Vercel, the watch endpoint listens for the caller's own Supabase Realtime notifications and periodically refreshes. Android refreshes every eight seconds while the screen is composed. No background push guarantee.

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
| ../.github/workflows/connected-v1.yml | GitHub-hosted build for this branch. The root Gradle wrapper is reused |

### Business rules

Harkirat Singh owns 50% and handles technology, branding and growth. Gurpreet Singh Benipal owns 50% and handles healthcare operations, recruitment and verification. Both have the same standard financial scope. Harkirat has technical Super Admin permissions. There is one unique seat per partner. Neither seat may self-approve. Only client and provider workspaces can be selected at registration.

Bookings last one hour in v1. Provider prices are stored in integer paise and constrained to ₹0.10 increments so the 20% charge can split evenly. The server selects the current fee and rejects a stale quote. Payments debit simulated cash and credit escrow. Completion moves escrow to provider liability and company revenue. Approval clears liability against cash. Gross allocations are accounting entries only. Beneficiary changes are approval records with a simulated limit and no bank coordinates. Adjustments are one-direction simulation entries. The requests are immutable. Cancellation and replacement of a pending financial request require a future reversal workflow.

LIVA and ATLAS never commit actions. A future optional language model should receive only role-filtered, redacted selector outputs. Its text must have no authority to trigger tools, modify permissions, initiate tracking or settle orders.

## Hosted recovery and testing

Staging is already provisioned. Use the [read-only recovery checks](../.github/longliv/README.md). Never run an empty-project setup, seeder or initial migration bundle against the installed project.

Vercel uses SUPABASE_URL, SUPABASE_ANON_KEY and LONGLIV_LIMIT_KEY as sensitive environment variables. A successful password grant through the rate-limited API registers the new Supabase session for up to one hour. Database access checks the original session, role, user status, expiry and this gateway approval. Sign in again after expiry. The API keeps web sessions in HTTP-only cookies and returns a bearer token to native clients. The service-role key is not needed on Vercel.

The five-attempt rule applies to the application login gateway. Direct Supabase Auth can still issue tokens independently because the password verification hook is unavailable on the current plan. Those tokens cannot access LongLiv records. The remaining risk includes direct password checks and direct Auth account functions. Do not use this setup commercially.

The hosted tests use Node 24, Playwright, an owner-only PRIVATE_DIR outside the checkout, WEB_ORIGIN, SHOTS, SUPABASE_URL and SUPABASE_ANON_KEY. The booking fixture has already run. It refuses to repeat financial activity over existing test data. Run check.mjs and sync.mjs separately, as logout closes shifts. The dedicated lockout.mjs test is only for the synthetic outsider and must run last from a clean test network. It consumes the five-attempt allowance for the address for up to 15 minutes. No real money or patient data belongs here.

The native build workflow uses the Android SDK and Gradle. APK verification checks signatures, IDs, versions and checksums. The separate emulator workflow uses the original artifact while retained. Use the downloaded packages after artifact expiry.
