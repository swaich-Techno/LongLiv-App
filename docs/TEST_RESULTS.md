# Test results

Verified on 11 December 2026 with the repository's pinned JDK 17, Android SDK 36, and Gradle wrapper.

## Release gates

| Check | Result | Evidence |
|---|---|---|
| Public Android debug APK | Passed | `:app-public:assembleDebug` completed successfully. |
| Management Android debug APK | Passed | `:app-management:assembleDebug` completed successfully. |
| Android lint | Passed | Lint completed for both apps and both shared modules. |
| Android JVM unit-test tasks | Passed (`NO-SOURCE`) | All four `testDebugUnitTest` tasks completed successfully; this release does not contain module-local JVM tests. |
| Kotlin policy contract tests | Passed | The separate policy-contract test suite completed successfully. |
| Backend TypeScript compilation | Passed | The backend compiled without TypeScript errors. |
| Backend behavioral tests | Passed | 3 passed, 0 failed: money calculation, booking-state order, and deterministic maker-checker payout approval. |
| Demo portal TypeScript check | Passed | All API and library TypeScript files type-checked successfully. |
| Repository contract verifier | Passed | Required modules, migrations, documents, contracts, and release settings were present. |
| Provider agreement PDFs | Passed | Both English and Punjabi PDFs rendered and their text was extractable. |
| APK metadata and signatures | Passed | Package IDs, version 0.4.0-staging (code 40), SDK levels, debug signatures, and SHA-256 hashes were inspected. |

## APK fingerprints

- `LongLiv_Assist_v0.4.0-debug.apk`: `bcfefe2fbc8119b37eca7227097ab16b86a40da0e97a7923154c944dad13ae53`
- `LongLiv_Management_v0.4.0-debug.apk`: `31c3413f44fe29fe7b2b2b2739148e7784a207d360e7a208ccde8e842a567796`

## Honest coverage note

The Android modules currently have no local JVM test source files, so Gradle correctly reports those test tasks as `NO-SOURCE`. Business-policy behavior is exercised by the separate Kotlin contract suite and backend tests. Device/emulator UI tests, accessibility automation, and production load/security testing remain future release gates.
