# LongLiv staging activation

The deployment targets only the dedicated LongLiv staging reference in inspect_staging.py. Keep v0.4 and production data separate. This is synthetic staging. All financial actions remain simulated.

The LongLiv staging workflow runs on this branch when its staging scripts change. Only commits marked `[activate staging]` run the one-time installation. Use the marked run’s **Re-run failed jobs** control after updating the repository secret. Changing a secret alone does not trigger a job. Stop if any users already exist. Never delete identities or reset the project to repeat a test.

The short-lived `SUPABASE_ACCESS_TOKEN` must be scoped to this project. In addition to the working read scopes, the Management API needs `database_migrations_write` to apply the schema and demo seat assignments. The Auth configuration endpoint requires `auth_config_write` and `project_admin_write`. The Supabase admin user API needs a server key, retrieved in the job with `api_gateway_keys_read` and `api_gateway_keys_secret_read`. The password verification hook depends on project eligibility. No plan changes are made. Rotate or revoke the temporary token after activation.

The preflight checks inventory and project-level write status. The workflow combines eight migrations in numeric order and records the individual file hashes inside the same migration. It refuses to install over existing data. It can resume an identical installation before account creation. After a partial user provisioning failure, retain the encrypted artifact and inspect the role counts before continuing.

The Vercel deployment uses a public Supabase client key and a separately generated login limiter key. The migration stores only the SHA-256 digest for this deployment. Keep the original key in Vercel. Changing that key requires a coordinated digest rotation. No Supabase administrator key goes to Vercel or a device.

The encrypted handover uses RSA-OAEP SHA-256. Only the corresponding private key in the Cloud workspace can open it. It includes public SDK configuration and, after provisioning, synthetic test logins only. Never commit the private key or decrypted credentials. The separate outsider is for access isolation tests. Use the four panel identities for the demonstration.

Before reporting a connected release, test all roles with the hosted app, run the booking scenario once, confirm payment and payout amounts, check direct Auth lockout, and verify notification delivery and the shift end. Do not use real location, health or payment data.
