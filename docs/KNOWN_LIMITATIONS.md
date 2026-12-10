# Known limitations

- This is a staging demonstration, not a production healthcare or emergency system.
- LIVA and ATLAS are deterministic contracts in this release; no external model is called.
- Payments are simulated and accept only synthetic beneficiary references.
- The mobile UI uses demonstration state until authenticated Supabase clients are wired into a later release.
- Location collection is represented by a native foreground service and consent rules; production geospatial dispatch and retention jobs require device and infrastructure validation.
- Provider agreements require review by qualified Indian counsel before real-world use.
- Debug APKs are suitable for controlled testing only and are not release-signed Play Store artifacts.
- The Android build intentionally retains the legacy Kotlin/AGP compatibility flags requested for this release. They emit deprecation warnings and must be migrated before Android Gradle Plugin 10.
- Android module-local JVM tests are not present in v0.4.0; policy contracts and backend behavioral tests provide the current automated business-rule coverage.
- The Supabase project must have all migrations applied and test identities created before authenticated end-to-end demonstrations can run.
