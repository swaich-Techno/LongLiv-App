# Android architecture

The project is a Gradle multi-module native Android application.

- `app-public` is the client/provider Compose application.
- `app-management` is the internal management Compose application.
- `core/common` owns shared domain models and policy rules.
- `core/designsystem` owns the emerald, teal, gold, and ivory visual system.

Both apps target the stable Android API 36, require API 26 or newer, and use Navigation Compose. Debug builds add `.staging` to the application ID so staging and future production installations cannot be confused.

View models hold screen state and call pure domain rules. UI composables render that state. The location foreground service is isolated in the public app, and finance rules stay in the shared domain module so the management UI cannot silently bypass them.
