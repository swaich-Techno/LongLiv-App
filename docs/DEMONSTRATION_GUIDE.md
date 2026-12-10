# Demonstration guide

This repository is a safe staging demonstration of LongLiv Assist v0.4.0. It contains two native Android apps, a protected web portal, a simulated payment adapter, and synthetic database fixtures.

## Public app walkthrough

1. Open the public app and switch between Client and Provider roles.
2. As a client, browse services and provider cards, then create a demonstration booking.
3. Move the booking through requested, accepted, in-progress, and completed states.
4. Open LIVA to see deterministic, non-clinical assistance; it never diagnoses or prescribes.
5. As a provider, review the agreement and permission disclosures before starting a shift.
6. Start location sharing only after explicit consent. Stop the shift to stop location collection.

## Management app walkthrough

1. Review the overview and live-operations screens.
2. Inspect provider verification records and finance summaries.
3. Create a payout request as one partner.
4. Observe that self-approval is refused.
5. Approve as the second partner and run the simulation. No bank or real beneficiary is contacted.
6. Open ATLAS to see deterministic operational explanations and escalation suggestions.

## Protected portal

The Vercel portal requires Basic username `demo` and the secret stored only in Vercel as `DEMO_ACCESS_TOKEN`. Its payout endpoint accepts only beneficiary references beginning with `sim_`.

All people, bookings, money movements, and locations in this demonstration are synthetic.
