# Recover the existing LongLiv staging installation

Run **LongLiv staging** on the development branch. The normal path runs recover.py with read-only management queries. It checks the project identity, two original Supabase history entries, checksums of the eight original files, both role columns, RLS coverage, expiry schedule, five confirmed synthetic identities and both partner assignments. It checks the ninth checksum when installed and reports aggregate operational results without private contact or login details.

The historic activation run returned SQLSTATE 42702 because auth.users and ll.user_roles both contain role. The management API had already committed both partner assignments. Always use r.role in SELECT and GROUP BY, with u.email_confirmed_at for the Auth filter. Role mismatches halt recovery and are never silently repaired.

The live installation must never run bootstrap.py, activate.py or a seed script. The workflow has no step invoking them. A commit bearing the explicit marker `[session upgrade]` can apply only 009_gateway_sessions.sql, after verifying the existing project, eight original hashes, demo IDs and absence of the new objects. The script checks the stored digest and migration history on repeat runs and skips the write. It never modifies accounts, prior migrations or partner seats. A single concurrency group serializes jobs.

The application uses Supabase Auth and a separate sensitive Vercel limiter key. Only a newly authenticated session proven by the gateway can access the shared application data. The password verification hook was declined by Supabase with HTTP 402. It remains off. Direct Auth password checks still fall outside the gateway limit. Treat this as a controlled synthetic prototype.

The repository token can be reduced to read-only or revoked after validation. Keep all test credentials and decryption material out of source and logs. Download the private handover separately.
