# LongLiv Assist · Connected prototype 1.0

Everyday support.

This folder contains the v1 project. Its parent repository also contains v0.4, which uses a different backend design. The two versions must stay separate. This build is for synthetic demonstrations only. Use no real money, personal identity records, medical data or bank credentials.

## Try it on a phone

Use the **private Cloud preview** in the delivery message while this workspace is running. The public and management entries use different session cookies. Use two separate browser profiles or regular and private browsing for two people in the same workspace. Alternatively log out between roles. Logging out of Day Care ends the active shift. The four credentials file is private and separate from this repository.

The two public Vercel routes are [Assist](https://longliv-connected-v1.vercel.app/) and [Management](https://longliv-connected-v1.vercel.app/management). The project is isolated and deployed. It reports staging offline until its own Supabase configuration is supplied. The APKs target that same HTTPS origin. They have no access to the owner's private Cloud preview. Keep the Cloud demonstration passwords in the Cloud environment only.

## Demonstration

1. The staged Day Care account already has five years of synthetic experience, a 12 km radius, a ₹1,000 hourly offer, a recorded agreement and physical checklist. To demonstrate setup with a new provider after email delivery is configured, choose Create account → Day Care, verify the email, open Profile, save the offer, read the agreement and affirm one language. Have the Admin check the six items under Operations. Record only a synthetic review. A signed blank cheque is unsafe. Have counsel review alternatives.
2. On Day Care Overview add a future window at least two hours long. Times use the device time zone. Start the non-GPS web shift. On Android, after hosted activation, sharing requires a separate consent and permissions step. It is optional.
3. On Client → LIVA choose Provider Matcher. In Overview choose a verified available provider, then a future free hour within the window. Confirm the displayed ₹1,200 total. For the same time on different phones, check time zones.
4. Day Care → Bookings → Accept. The client records the simulated payment. Day Care starts and finishes service. The client confirms completion, then can rate or complain. Use the booking thread for messages or Support for company help. Use words without numbers. Never use this prototype for emergencies.
5. In Management → Bookings one partner requests payout. Finance shows the immutable amount and waits for the other partner. Self-approval is rejected by PostgreSQL. The second partner signs in and approves in Finance. Review the simulated journal download and ATLAS → Report Generator. A fresh run adds another ₹1,000 payout, ₹200 gross and ₹100 per partner. The supplied demonstration already contains one released booking.
6. Super Admin → System → Benipal Laboratory records a synthetic blood or urine pickup. A ₹100 fee records ₹20 separately for Harkirat. No patient data is needed. The Admin cannot read that report.
7. End the shift and check Operations. Cloud web changes use five-second polling. On a configured hosted deployment, the watch endpoint listens for the caller's own Supabase Realtime notifications and periodically refreshes. Android refreshes every eight seconds while the screen is composed. No background push guarantee.

## What each part does

| Path | Responsibility |
|---|---|
| db/001_core.sql through 006_refunds.sql | Database constraints, deny-by-default RLS, identity checks, workflows, invitations and immutable ledgers |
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

## Finish permanent hosting from Android

1. Open GitHub in Chrome, switch to desktop site if needed and go to Settings → Applications → Installed GitHub Apps → ChatGPT Codex Connector → Configure. Include **swaich-Techno/LongLiv-App**, check repository contents and workflow write access, then save. Reconnect GitHub under ChatGPT Settings → Plugins if required. Request a push of the existing Cloud branch. No merge into v0.4 is needed.
2. Use the Supabase Dashboard to identify a fresh, dedicated demo project. Stay on the free plan. Stop if creating or restoring a project requires payment. The Auth trigger in this release is project-wide. Never apply these migrations to a shared or live project. In Codex Cloud environment settings, provide a temporary SUPABASE_ACCESS_TOKEN as a secret, and identify your demo project by its name or reference. Keep credentials out of chat. Authorised Cloud setup can apply the six migrations in order and seed a new set of accounts. Revoke the temporary token after setup.
3. The isolated Vercel project is **longliv-connected-v1**. In Settings → Environment Variables its server needs SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY from that one dedicated project. Never prefix them with NEXT_PUBLIC. Redeploy after setting them. Configure Supabase email confirmation, the site URL and recovery redirect for the dedicated Vercel domain. Enable a 15-minute ll_expire schedule with pg_cron or an equivalent trusted scheduler if the extension was absent during migration. No private preview credentials should go to Vercel.
4. To invite an operator on an empty staging project, use the Supabase Auth dashboard to invite a verified partner and bind the exact resulting Auth UUID to the approved legal partner name in ll.invitations through the database owner. First management login within 24 hours claims the seat. The two seeded demo seats must never be reused for live partners. MFA gating is prepared in ll.settings.require_mfa. Keep it disabled until a tested AAL2 enrollment and challenge UI is available.
5. Open the GitHub repository → Actions → Connected prototype v1. A push containing the workflow and changes on the named branch starts the build. Download the artifact, extract the ZIP, and select the appropriate APK. Each ephemeral debug key may differ. Avoid overwriting any previously installed build. Current v1 uses separate Android IDs from v0.4.
6. Require independent legal, privacy, financial, security and physical-device review before any commercial activation. Live rails require separate bank and processor maker-checker rules, verified raw webhooks, durable event deduplication, currency and settlement reconciliation, dispute handling and external approval. No funds move in this build.

## Cloud maintainer notes

Use Node 24, the checked-in lockfile and the web package scripts in connected/web. The development environment uses PostgreSQL 17.12, Supabase Auth 2.199.0 and PostgREST 16.7 behind a loopback gateway. Mailpit captures test email privately. No production mail was sent. Cloud runtime files and database volumes are intentionally separate from source. The private environment is temporary.

For isolated automated setup, set PRIVATE_DIR outside Git with owner-only permissions and ISOLATED_DEMO equal to SUPABASE_URL. Use web/seed.mjs once in a fresh, migrated project, then apply the generated private partners.sql with the database owner's access. The script uses Supabase Auth admin creation and writes random credentials only to the private directory. Run web/scenario.mjs before the browser suites. Run web/check.mjs and web/sync.mjs sequentially since logout ends a shift. TEST_LIMIT=yes deliberately locks the test network for up to 15 minutes and should run last on a disposable network. The isolated email-test.mjs only runs against the Cloud inbox. SQL guard and joint tests require recent synthetic sessions and roll back their test writes. Never commit the credentials, Auth keys, local files or SQL seat assignments.

Use the Cloud build workflow for Android. Its SDK script verifies signature, launch activity, application ID and package version and writes SHA-256 checksums. The two APKs are development builds. See TEST_REPORT.md for the observed results and gaps.

## Authentication update after the first handover

Migration 007 adds the password verification hook tested on the isolated Cloud Auth service. Apply it after 006. Setting the hook URI to `pg-functions://postgres/public/ll_password_check` and enabling the password verification attempt hook is a separate Auth configuration step. Confirm this feature is included in the project's current plan before enabling it. If unavailable, keep the deployment marked as lacking direct Auth lockout. The SQL migration alone cannot enforce that rule. Five failed checks lock the known account for the remainder of a 15-minute window. No password material is stored. Use tests/scope_and_lockout.sql only with the isolated seeded demonstration and recent test sessions.

The staging-check GitHub job performs a read-only identity check when a repository SUPABASE_ACCESS_TOKEN secret is available. It never deploys migrations. The native job uses the official Android SDK installed on the hosted runner, avoids the obsolete tools package and verifies both APKs.
