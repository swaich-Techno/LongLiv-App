# Database schema

Six ordered migrations create the staging schema. The 54 tables cover identities and roles, services, bookings, consented shift tracking, provider verification, pricing, commissions, invoices, payouts, audit events, login throttling, notification records, retention work, and AI audit metadata.

Important links are enforced with foreign keys. Money is stored as integer paise. Booking states and financial states use constrained values. Sensitive actions append audit records rather than editing history in place.

Run migrations strictly by filename order. `supabase/seed.sql` contains synthetic fixtures only.
