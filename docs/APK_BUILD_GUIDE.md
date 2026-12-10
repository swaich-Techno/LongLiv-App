# APK build guide

Prerequisites are JDK 17, the stable Android SDK 36, Android Build Tools 36, and network access for pinned dependencies.

On Windows run `scripts/build-apks.ps1`. On macOS or Linux run `scripts/build-apks.sh`. The scripts execute repository checks, unit tests, lint, and debug APK assembly for both apps, then copy named APKs and SHA-256 checksums into `outputs`.

Debug APKs are staging artifacts and are not Play Store releases. Verify them with `scripts/verify-apks.ps1` or `scripts/verify-apks.sh` before installation.
