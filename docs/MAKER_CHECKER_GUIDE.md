# Maker-checker guide

Maker-checker means one real person starts a sensitive money action and a different real person approves the same frozen action.

## Flow

1. Maker signs in and creates a request.
2. Server validates authority, business state and amount.
3. Server freezes type, amount, currency, beneficiary and destination version, then records a payload hash.
4. The maker cannot approve their own request.
5. The other authenticated partner reviews the exact frozen facts.
6. Approval is transactional: verify different actor, pending state, unchanged payload and no concurrent decision.
7. Only then may a separate backend worker submit the approved operation.
8. Record provider result and reconcile it independently.

Admin and Super Admin roles held by one person are still one person. Role reassignment cannot create a second approver. Any material change to amount, beneficiary, destination, commission rule or supporting reference invalidates approval and starts a new request.

## Actions requiring dual approval

Payout batches, refunds, expenses, withdrawals, distributions, bank/beneficiary/settlement destination changes, commission rules and financial adjustments. The same pattern should protect corrections with money impact.

## What ATLAS does

ATLAS-09 may show who is waiting, age and invalidation. It cannot approve, reject, reassign or extend. ATLAS-20 may flag delay or configuration risk but cannot freeze or release anything.

## Failure handling

A partner dispute must not unlawfully withhold correctly earned provider money. Document escalation and expected timing. A provider/API submission failure returns to a controlled retry/review state; approval is not reused if the frozen payload changed. Use idempotency to prevent two workers from paying once each.

## Tests

Test self-approval, same person with two roles, changed amount, changed beneficiary, expired request, two simultaneous approvers, role reassignment, replay, duplicate worker, provider timeout and database rollback. Confirm the bank/provider itself supports the promised external approval; never describe an app-only check as bank-level dual control.
