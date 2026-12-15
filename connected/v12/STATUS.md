# LongLiv 1.2 staging handover

[Public site](https://longliv-assist-v12.vercel.app/) · [LL Management](https://longliv-assist-v12.vercel.app/management) · [Web deployment](https://longliv-assist-v12-hlwjzglm4-swaich-technos-projects.vercel.app/) · [Android build and web regression](https://github.com/swaich-Techno/LongLiv-App/actions/runs/49555020478) · [Signed Android release workflow](https://github.com/swaich-Techno/LongLiv-App/actions/runs/49556457880)

[LongLiv Assist APK](https://github.com/swaich-Techno/LongLiv-App/releases/download/v1.2-staging/LongLiv_Assist_v1.2.apk) · [LL Management APK](https://github.com/swaich-Techno/LongLiv-App/releases/download/v1.2-staging/LL_Management_v1.2.apk) · [SHA-256 checksums](https://github.com/swaich-Techno/LongLiv-App/releases/download/v1.2-staging/SHA256SUMS)

## Passed

- The redesigned website and protected management entry passed browser checks at 360, 390, 768, 1024 and 1440 px. The review covered keyboard focus, service selection through sign-in, Gurmukhi font rendering and horizontal overflow. The authenticated management interface adds a release queue, search, a provider map and a financial summary table.
- All eight approved staging identities signed in on the hosted deployment and saw their expected roles and clean dashboards. Management used the authenticator factor. Anonymous and invalid-token management reads were rejected. Supabase project `pwlusueiytnuvzmkfimt` reported RLS on all 65 v1.2 tables. The deployment uses Supabase Auth and Google OAuth with PKCE. The two Android callback URLs and the Google redirect were verified. A [fresh CI runner](https://github.com/swaich-Techno/LongLiv-App/actions/runs/49557185612) confirmed the first five invalid attempts reached authentication and the sixth returned HTTP 429 with a retry interval. A direct Supabase Auth grant issued a token for a staging account but its protected database read was denied.
- The public map shows the approved 15 km circle and four towns. Straight-line distances from the centre are approximately 10.14 km to Samrala, 12.10 km to Khanna, 7.66 km to Payal and 9.78 km to Doraha. Tests cover the boundary, inaccurate fixes, unknown locality labels, independent driver pickup and destination validation, and ownership. Every service address still requires an authorised review.
- [Hosted rollback tests](https://github.com/swaich-Techno/LongLiv-App/actions/runs/49507219089) covered prepaid booking, arrival and completion, overlap and duplicate protections, provider release, safety exceptions, payout reservation, approval and simulation settlement, ownership and financial access, Google alias roles, and IST rotation. A ₹1,000 fee produced a ₹1,200 simulated charge and ₹100 per partner. The Benipal Laboratory commission remained separate. Bookings and journals were empty after rollback.
- [Hosted provider UPI guard](https://github.com/swaich-Techno/LongLiv-App/actions/runs/49508345971) rejected shift start, booking acceptance and payout requests without verified payment details. Ten Node regression tests and the Next.js build passed. Live LIVA and ATLAS responses were verified with authorised staging accounts, and all 35 skill definitions remain in the repository.
- The Android application IDs are `in.longliv.v1.assist.stage12` and `in.longliv.v1.management.stage12`. Both are version 1.2, code 120. GitHub Actions verified both signatures and installed both release files alongside their v1.1.1 counterparts. Downloads from both public release URLs matched the signed binaries byte for byte. The dedicated staging key has SHA-256 certificate fingerprint `447f9ec49d60c2d269d134124ea1e6d9c8d5cfeb4981928b4631035b959e1526`. The previous signing key was unavailable. The new package identities preserve the earlier installations and their data, with separate app storage for each release.

## UPI and accounting

| Feature | Implemented | Staging configuration | Verified | Active |
| --- | --- | --- | --- | --- |
| Partner payment profiles | Restricted proposal and joint review workflow | Both supplied values present as proposals | Presence only | No |
| Daily rotation | Continuous Asia/Kolkata alternation | Simulation schedule. Real activation date and starting seat require joint approval | Twenty-eight consecutive dates and midnight IST in rollback | Simulation only |
| Mandatory provider UPI | Registration, private payout details, independent verification and dispatch gate | All four categories | Hosted denial for an unverified provider | Yes |
| Customer checkout and reconciliation | Simulation and a gated manual UPI UI for QR, intent, reference and review | Real checkout locked | Simulated accounting and lock verified. Real receipt and refund testing pending | Simulation only |
| Provider payout requests | Eligible balance, reservation, frozen destination, approvals and separate settlement | Simulation | Rollback test of duplicate prevention, self-approval rejection, independent approval and settlement | Simulation only |

## Pending verification

- The founder must complete verified Google sign-in and MFA at the existing management URL to activate the pinned Super Admin identity for the existing partner seat. A Google alias review, suspension and revocation were exercised inside a hosted rollback test. A live founder callback has not completed.
- Password recovery returns a generic message and uses a secure PKCE callback. Delivery to a real customer mailbox is pending a verified SMTP sender and a round-trip test. Direct Supabase Auth grants remain outside the application's five-attempt gateway. A direct grant needs independent LongLiv session authorisation before accessing protected records.
- Automatic review blocked copying demo credentials and an authenticator seed into CI. Physical Android sign-in, locked-screen GPS, interruption recovery, permission withdrawal, location notification delivery and push notification delivery remain unverified. The Android installers and the two home-screen apps are separate. No native iOS build was produced.
- Core screens and assistant titles have Punjabi translations. A final language review of all messages, dynamic text and accessibility labels on phones is pending.

## Phone acceptance

1. Install both Android APKs alongside the existing apps. Verify launcher names, client sign-in, and management sign-in with the authenticator code. In Safari open the public and management URLs separately, then use Share and Add to Home Screen for each.
2. On a provider device with approved verification and UPI, grant location only during a test shift. Walk a short route, lock the screen, lose and restore connectivity, and check timestamps in management. Revoke permission, end the shift, and sign out in separate tests. Location updates should cease. In-app alerts and physical push delivery should be recorded separately.
3. Verify one real recovery inbox with the approved sender. Complete the founder Google flow and MFA. Independently verify the supplied payment destinations and agree on the date and rotation only if deciding to proceed with a separately authorised pilot.

Earlier deployments and the v1.1.1 apps remain available. Real payments and transfers remain disabled. Behind the current Vercel alias, the rollback deployment is `dpl_Hm7FaX2xeG1VRQsFGJfwEDASvse7`. No paid service was activated.
