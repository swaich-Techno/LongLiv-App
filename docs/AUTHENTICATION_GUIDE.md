# Authentication guide

Supabase Auth owns credentials. Application tables store profile and role data but never plaintext passwords. The intended staging roles are client, provider, manager, partner A, and partner B.

Use short-lived sessions, verified email or phone ownership, and a secure password-reset flow. The database records failed-login windows and exposes throttling helpers; clients should show a generic message so account existence is not leaked.

Test users should be created in the Supabase dashboard with temporary random passwords, then reset by the authorized tester. Do not place test passwords in Git, screenshots, documentation, or chat logs.
