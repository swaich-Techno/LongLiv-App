# Financial governance

Technology supports governance; it does not replace a bank, accountant, contract or independent oversight.

## Standard booking arithmetic

The provider chooses a fee. LongLiv adds 20 percent to the customer total; it does not deduct that charge from the provider fee.

```text
Provider fee:          INR 1,000.00
Company charge (20%):  INR   200.00
Customer total:        INR 1,200.00
Provider liability:    INR 1,000.00
Gross partner allocation basis: INR 100.00 each
```

The INR 100 amounts are gross allocation, not automatic withdrawal or final net profit. Agreed expenses, refunds, taxes and gateway charges must be accounted for. Compute on the server in integer paise and preserve the booking price snapshot.

## Separate laboratory rule

The approved Benipal Laboratory pickup module has a separate 20 percent commission and a separately authorised beneficiary. Do not split it into the standard partner pool. Access to its personal beneficiary ledger is separately restricted. Never store patient results, diagnoses or unnecessary medical details there.

## Journal rules

Use an append-only double-entry journal where appropriate. Do not silently edit or delete posted money history. Correct mistakes with a linked reversal and a new correct entry. Record public transaction ID, booking, masked gateway/bank reference, amount/currency/type/status, initiator, approver, creation/confirmation time and reconciliation state.

## Equal access and external controls

Both partners receive the same shared-business financial view. Super Admin gives technical capability, not extra ownership or unilateral money authority. Prefer a dedicated business current account, separate credentials, both partners' independent statements and bank/provider-supported dual approval. Application controls cannot restrain an unrestricted database owner or bank administrator.

## Release gates

No real collection or payout until merchant/business eligibility, KYC, current pricing/taxes, contracts, refunds, settlement, webhook security, reconciliation, dual controls and accountant/legal advice are verified. Development uses clearly labelled synthetic simulation only.
