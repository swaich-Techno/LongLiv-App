# LongLiv Assist v0.4.0

LongLiv Assist is a demonstration-stage native Android system for booking verified everyday support services. It contains two separate applications:

- `app-public`: the client and provider app (`in.bsocio.longlivassist`)
- `app-management`: the private operations app (`in.bsocio.longlivmanagement`)

Both apps use Kotlin, Jetpack Compose, Material 3, and a shared secure backend design. The repository also contains Supabase migrations and tests, a protected Vercel demo portal, LIVA and ATLAS skill specifications, and beginner documentation.

## Safety status

This release is for development and demonstration only. Payments and payouts are simulated. No real identity documents, phone numbers, patient records, bank credentials, or live money belong in the demo. Location sharing is opt-in, shift-bound, visible, and stoppable.

## Quick build

1. Install JDK 17 and the stable Android SDK 36.
2. Copy `local.properties.example` to `local.properties` and set `sdk.dir`.
3. Run `./gradlew :app-public:assembleDebug :app-management:assembleDebug`.
4. Run `./gradlew test lint` for local checks.

CI produces the two APKs, SHA-256 files, and verification reports. See `docs/DEMONSTRATION_GUIDE.md` and `docs/APK_BUILD_GUIDE.md` for the full handover.

## Demonstration accounts

The repository never contains passwords. Create the four staging identities through the documented invitation/reset procedure: Client, Day Carer, Admin, and Super Admin. Synthetic fixtures must stay in an isolated staging project.

## Important boundaries

- The public APK contains no management screen or hidden management route.
- Personal phone numbers are separated into a restricted backend table and never returned by ordinary app APIs.
- ATLAS is read-only.
- Financial changes require a distinct maker and checker.
- Live payment providers and production promotion remain disabled pending explicit approval, merchant onboarding, legal review, and independent security testing.
