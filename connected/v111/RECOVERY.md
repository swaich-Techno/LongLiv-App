# Access, signing and recovery · 1.1.1

## Management activation on one phone

Use the [partner portal](https://longliv-assist-v111.vercel.app/management) or **LL Management**. The private account list supplies the existing passwords. Each partner has a separate private authenticator setup file. The administrator is Partner 2. The super administrator is Partner 1.

1. Turn on automatic date and time. Use a trusted authenticator with a device lock. Add an entry manually and select a time-based key. Enter the setup key from the corresponding partner file. The settings are SHA-1, 6 digits and a 30-second period. Use a separate, clearly named entry per test seat.
2. Enter email, password and the current code. If the code was used on another tab or phone, wait for the next code. No SMS, QR scan or second device is necessary.
3. Store the setup key securely apart from passwords. Clear local text downloads and clipboard history after provisioning. Do not share screenshots or a combined credentials file. Each individual partner must control their own device before any real operational use. The founder has both test identities for simulation, so this does not prove two different humans participated.
4. To end other sessions choose **Sign out everywhere in 1.1.1** on Home. This ends the current shift and revokes application grants in the acceptance scope. It does not change the older sites or revoke every upstream identity token.

A managed server validates authenticator codes. PostgreSQL binds the verified step to the signed-in Supabase account and session, rejects replay and requires the second factor for the two partner seats. Partner sessions expire after at most 30 minutes. Public sessions expire after at most an hour. This independent TOTP gate does not issue Supabase AAL2 credentials.

### Lost phone or exposed factor

For a lost device, use the independently secured backup in an authenticator on a trusted replacement. Sign in and revoke other sessions. If the backup or device could be compromised, contact the named staging operator through a verified channel. Never accept a request by email alone or send an existing key by chat.

The operator must confirm the person and seat independently with both partners. Temporarily suspend the affected staging identity at Supabase Auth if necessary. In the owner-controlled Cloud workflow, expire all affected ll111.gateway_sessions, preserve factor_steps and audit history, replace only the affected seed with a new random 160-bit base32 secret in the sensitive Vercel LONG_LIV_FACTORS mapping and deploy. Retire access to prior preview endpoints with the old secret before reactivation. Rotate the password if necessary. Verify denial of previous sessions and confirm the replacement code works before restoring access. Preserve the other seat. Never disable the session gate for recovery. This process is operator-assisted. There is no public management signup or password-only MFA reset.

## Staging signature and backup

The two new application IDs end in stage111 because the older builds used ephemeral debug certificates. Leave v1.1 installed. Future updates need the exact 1.1.1 application IDs, a higher version code and the same staging key. Reserve a separate production identity for any future commercial release.

The staging certificate SHA-256 is **52bfb39f03156af44d0c83aec7905342a521f16fb3e180057a3753d186d1cb8f**. Its alias is longliv-stage. The encrypted RSA-4096 PKCS#12 keystore and its random passphrase are held separately in owner-only files in the private Cloud workspace outside Git. The actions runner receives public signature blocks and verifies their digests. It never receives the signing key or its password.

- Before retiring this Cloud environment, have the authorized Cloud operator back up the encrypted LongLiv-staging.p12 from the private v111 directory to owner-controlled encrypted storage. Transfer the separate storepass value directly into an approved password manager. Do not put either in GitHub files, workflow artifacts, a release ZIP, a support message or a shared phone folder. Keep recovery access for the two stores separate. This workspace is the current custody location. No external vault backup has been provisioned.
- On restoration use an isolated owner-only Cloud directory. Check the exported certificate against the fingerprint above before signing. If it differs, stop and restore the correct backup. Keep the original installed apps and data.
- A future build uses a reviewed GitHub Actions unsigned release artifact. Verify its commit and digest. Extract it into the unsigned directory under SIGNING_HOME. Use the official Android SDK and JDK 21 in Cloud. The owner-side script .github/v111/offline_sign.py reads protected files from SIGNING_HOME/private, pins the signer and produces signed files plus public detached data. It refuses unexpected changes to the unsigned file layout. Update the pinned workflow run and the version-specific output names when shipping a new version. Test installation over a prior staging build before distributing it.
- Loss of both the key and all recoverable backups prevents compatible updates with this identity. A new key requires a separate installation and careful migration. Never overwrite the pin merely to silence verification failure.
