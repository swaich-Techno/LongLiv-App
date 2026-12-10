# Payment integration

## Safe architecture

The Android app asks the backend to create an order. The backend calculates integer paise, records a unique idempotency key and calls one approved adapter. A provider-hosted checkout handles payment credentials. The backend trusts only a verified provider API response or signed webhook, never the phone's success screen alone.

```text
Client -> create order -> backend amount check -> provider checkout
Provider -> signed webhook -> deduplicate -> state transition -> journal -> reconciliation
```

## Adapter contract

Implement the same server-side interface for `SimulationPaymentProvider`, `RazorpayPaymentProvider`, `CashfreePaymentProvider` and `ApprovedBankTransferProvider`:

- create order;
- fetch/verify payment;
- verify raw webhook signature;
- normalise event with provider event ID;
- query settlement/refund state; and
- expose capability flags, never pretend an unsupported feature exists.

Only simulation is enabled by default. Sandbox needs authorised test credentials in server environment secrets. Live mode needs explicit approval, merchant onboarding, legal/accounting review and a separate release switch.

## State and idempotency

Keep environment and money state separate: `simulated|sandbox|live` and `pending|confirmed|failed|refunded|settled`. Store every provider event ID once. Out-of-order events are retained but may change state only when the state machine allows it. A duplicate webhook returns success safely and posts no second journal entry.

For the standard example, provider fee is INR 1,000.00 (100000 paise), company charge is INR 200.00 (20000 paise), and customer total is INR 1,200.00 (120000 paise). The provider liability remains 100000 paise.

## Secrets and webhooks

Secrets stay in restricted server environment variables. Verify the signature over the exact raw request body according to the selected provider. Apply size limits, timestamp/replay controls when supported, safe errors and rate limits. Never log signatures, secrets, card data, UPI PINs or full payloads containing unnecessary private data.

## Required tests

Cover tampered amount/currency/owner, fake app callback, bad signature, missing signature, duplicate event, out-of-order event, retry, concurrent confirmation, refund, reconciliation mismatch, sandbox/live label, disabled live mode and double-payment prevention across split settlement and payout adapters.
