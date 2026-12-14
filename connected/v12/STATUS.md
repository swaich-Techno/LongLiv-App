# LongLiv 1.2 development status

The development branch starts at the verified 1.1.1 release. The signed Android downloads below are 1.1.1.

- [LongLiv Assist APK](https://github.com/swaich-Techno/LongLiv-App/releases/download/v1.1.1-staging/LongLiv_Assist_v1.1.1.apk)
- [LL Management APK](https://github.com/swaich-Techno/LongLiv-App/releases/download/v1.1.1-staging/LL_Management_v1.1.1.apk)
- [SHA-256 checksums](https://github.com/swaich-Techno/LongLiv-App/releases/download/v1.1.1-staging/SHA256SUMS)

Each published download was compared byte for byte with the signed GitHub Actions artifact. The existing [LongLiv Assist 1.1.1 web entry](https://longliv-assist-v111.vercel.app/) uses the existing private test account handover.

## Implemented and checked

- Signed-out home, services, LIVA guidance and support links. Selecting a service opens sign-in and retains the selection. Provider onboarding opens at registration. The public page includes a schematic of the proposed zone.
- Haversine distance checks using the four supplied town centres. Tests include invalid positions, accuracy, an uncertain point on the edge, unknown localities and an out-of-zone destination. The draft requires a trusted address locality. Town centre tests do not validate the boundaries of a town or the eligibility of a specific address.
- Draft private schema for Firebase identity links and append-only zone versions. A disposable PostgreSQL runtime verified RLS, denied client access and rejected a change to an existing version. No hosted migration was applied.
- Official Firebase Admin SDK verification code for the planned login integration. The code requests token revocation checks, validates the project and verified provider, and returns only project and UID. Unit tests used synthetic claims. Live Firebase linking and application sign-in remain unfinished.

## Activation and release work

1. Sign in to the Firebase Console in the Cloud Browser tab left from this conversation using the intended Google account. The browser available to this run showed the Google sign-in screen. The file containing the previous staging signer is absent from this Cloud workspace. Restore it through approved private Cloud storage and keep the passphrase separate if it is unavailable in the next session.
2. Use the verified Firebase project and register the existing IDs `in.longliv.v1.assist.stage111` and `in.longliv.v1.management.stage111` for update compatibility. The existing certificate has SHA-1 `2a5353ec6d250c3b56e8bf4aca0670a0f7ee911d` and SHA-256 `52bfb39f03156af44d0c83aec7905342a521f16fb3e180057a3753d186d1cb8f`. Configure only the approved preview domain and deploy server credentials through its protected environment.
3. Authenticate once through the existing approved LongLiv session when linking it to a freshly verified Firebase identity. Keep the two partners assigned by LongLiv's database and the existing partner authenticator requirement. Validate real callbacks, recovery, linking, expired and revoked sessions before enabling replacement authentication.
4. Complete backend address enforcement, dispatch release and exception review, provider payout requests, UPI configuration and the operational dashboards. The supplied payment addresses were excluded from source, downloads and logs. Ownership and joint approval are still pending, and real payments remain disabled.
5. Run the physical phone acceptance checklist from 1.1.1 against the completed 1.2 build, then publish the signed installers and verified staging URL. See [physical Android checks](../v111/PHONE.md).

The current 1.2 candidate has no authenticated Vercel deployment or signed final Android packages. The existing staging database, deployments and test accounts were preserved.
