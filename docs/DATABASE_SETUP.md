# Database setup

1. Create a dedicated Supabase staging project in an India region.
2. Keep the generated database password in the platform secret store; never commit it.
3. Apply every file in `supabase/migrations` in lexical order.
4. Apply `supabase/seed.sql` only to staging.
5. Run `supabase/tests/database_spec.sql` and confirm it completes without an exception.
6. Create test identities through Supabase Auth, not by inserting plaintext passwords.

For CLI use, link the staging project and run `supabase db push`. Use `supabase db reset` only against an intentionally disposable local or staging database.
