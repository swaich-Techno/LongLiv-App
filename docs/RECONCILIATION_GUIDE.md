# Reconciliation guide

Reconciliation asks: “Does our record match independent payment/provider/bank evidence?” A green app screen is not enough.

## Daily matching keys

Compare internal order/payment/payout ID, provider event/reference, currency, amount, status, booking/provider liability, timestamps, settlement batch and masked bank reference. Exact keys vary by provider and must be documented.

## Buckets

- Matched: both sources agree.
- Pending timing: expected provider delay within its documented window.
- Missing internal: external event has no internal record.
- Missing external: internal confirmed/settled claim lacks provider evidence.
- Amount/currency mismatch.
- Duplicate event or possible duplicate payout.
- Refund/chargeback mismatch.
- Unknown bank transaction.

Never “fix” a mismatch by editing old journal rows. Investigate, preserve evidence and use an authorised reversal/adjustment with maker-checker where money is affected.

## Routine

1. Import/query an authorised read-only provider report.
2. Normalise references and integer paise.
3. Match deterministically; retain source timestamp and report identity.
4. Put exceptions in a human queue with neutral reason codes.
5. Resolve using documented evidence and approvals.
6. Re-run and sign off; keep the reconciliation record and totals.

Both partners need independent access to shared reconciliation results. Beneficiary-only laboratory details remain separately scoped, while required shared accounting totals follow the agreed policy.

## Tests

Use synthetic fixtures for exact match, delayed settlement, missing side, duplicate webhook, duplicate payout, wrong amount, wrong currency, out-of-order event, refund, reversal, unknown bank row, provider report outage and partial date range. ATLAS-07 and ATLAS-20 may report exceptions only; they cannot mark reconciled or move money.
