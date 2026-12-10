# Payment options - decision guide

Checked against official public material on 10 December 2026. This is a shortlist, not confirmation that LongLiv is eligible, approved or priced. Obtain written provider terms, KYC requirements, current fees/taxes, settlement timing and support commitments before activation.

| Option | Useful capability | Questions before choosing | Development status |
|---|---|---|---|
| Razorpay Gateway + Route | Customer collection, linked accounts, controlled transfers and settlement plans | Is this exact marketplace/service-provider model eligible? What onboarding does every linked provider need? Can two partners independently view reports? Which provider-side controls are truly maker-checker? | Adapter only; simulation default |
| RazorpayX | Business-funded payouts from an eligible account/product | Is the entity/account eligible? What approval roles, limits, cooling periods and reconciliation exports exist? How is duplicate payment prevented if Route is also used? | Disabled until onboarding and approval |
| Cashfree Payments + Easy Split | Collections, vendor splits/settlements, refunds and reconciliation | Is the entity/use case eligible? What vendor KYC, schedules, fees and approval controls apply? Does Easy Split already pay the provider so a second payout must be disabled? | Adapter only; simulation default |
| Cashfree Payouts | Business-funded provider payout | What account funding, maker-checker, beneficiary-change and report controls are supported for the approved plan? | Disabled until onboarding and approval |
| Dedicated business current account + merchant UPI | Direct business banking, merchant acceptance and independent statements | Does the bank offer genuine dual authorisation for beneficiaries and transfers? Can both partners independently access statements? How are APIs/webhooks secured? | Recommended governance foundation; no account action |
| Personal UPI or cash | Simple but weak separation and reconciliation | Can it be avoided? If cash is later approved, who issues numbered receipts and performs dual confirmation? | Not the default |

## Non-negotiable rules

- Never store raw card data, CVV or UPI PIN.
- The server creates the order and verifies identity, ownership, currency and amount.
- An Android success callback is not payment proof. Verify provider API and signed webhook.
- Label every event `simulated`, `sandbox` or `live`.
- Never pay the same provider share through both split settlement and a separate payout.
- No live merchant activation, real transfer or paid resource without explicit approval.
- Do not operate an unlicensed wallet, escrow or payment aggregation service. Obtain legal/accounting review.

## Official starting points

- Razorpay Route: https://razorpay.com/route/
- RazorpayX terms: https://razorpay.com/x/terms/
- Cashfree Easy Split documentation: https://www.cashfree.com/docs/api-reference/payments/latest/split/easy-split-overview
- NPCI UPI merchant FAQ: https://www.npci.org.in/what-we-do/upi/faqs
- RBI Payment Aggregator Directions (2025): https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=12896

Prices and product rules change. Re-check these sources and obtain provider confirmation at the decision date.
