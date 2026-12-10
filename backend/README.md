# LongLiv backend domain (v0.4.0)

This package holds pure business rules and provider adapter contracts. PostgreSQL
RPCs in `supabase/migrations` remain authoritative for booking state, money,
maker-checker approval, privacy, and audit records.

`SimulationPaymentProvider` never calls a bank or payment network. Its references
are deterministic from an idempotency key, while durable idempotency is enforced
by unique database constraints. Replace it later with a real adapter implementing
`PaymentProvider`; do not weaken the database approval checks.

No credentials belong in this package. Configure secrets only in the deployment
platform and keep production data out of fixtures.

