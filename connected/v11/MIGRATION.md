# Database migration and clean start

The [preflight](https://github.com/swaich-Techno/LongLiv-App/actions/runs/49199155247) inspected the existing LongLiv project pwlusueiytnuvzmkfimt. The previous scope had five synthetic identities, one released booking with its payment and payout and one separate laboratory commission. No previous positions or expenses were observed. The older financial records stay append-only.

## Changes made

- The [schema installation](https://github.com/swaich-Techno/LongLiv-App/actions/runs/49200258902) added longliv_practical_scope. The installer checks the original order, a new namespace, the migration digest, the restricted archive and row security. It uses a single migration assembled from the existing nine source migrations under a new namespace and the three v11 SQL extensions. The original business tables remain in ll. The shared registration trigger routes practical11 signups away from the old directory. Auth allows the new site as an additional redirect.
- ll11.archive holds a restricted snapshot of the identified synthetic booking, related postings, approvals, commission, events and laboratory test. Other historical records stay in their original scope. The new API targets ll11 functions and public.ll11_notifications. RLS is enabled on 51 of 51 application tables for this release. Access requires a confirmed active user and gateway session for this scope. Both releases share one Supabase Auth project.
- The [roster migration and post-check](https://github.com/swaich-Techno/LongLiv-App/actions/runs/49201193158) provisioned eight distinct synthetic identities with confirmed email status. One-time migration longliv_practical_roster assigned each of four unverified provider categories once, two clients and two distinct financial seats. The installation checked for membership overlap. The total number of Auth users rose from five to thirteen.
- The two named collection profiles have no configured UPI IDs or approved versions. Database configuration blocks live payments. The archive is inaccessible from the prototype dashboards.

## Clean handover

After native login checks, hosted inventory counted 8 members, 4 providers and zero bookings, payments, payouts, financial journal entries and laboratory commissions. The partner API returned zero balances, allocations, liabilities, settlements and collections. Independent client and administrator sessions could still open the original v1.0 booking. Neither session could read the new scope.

The schema generator is .github/v11/bundle.py. The rendered file digest, including its final newline, is c0111071e0957d2e9bdab85f02f2402b66f0bace0ab8b66d96e2b0a83d978092. The installer hashes the body before the generator prints its final newline. The roster script contains no account passwords. Do not replay either migration, run bootstrap, reset the project or reseed the current users. For subsequent changes, add a new reviewed migration. To return to v1.0 use its original site and credentials without removing v1.1 records.
