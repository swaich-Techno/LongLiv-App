import assert from 'node:assert/strict';
import test from 'node:test';
import { canTransitionBooking, quoteWithCommission, SimulationPaymentProvider } from '../src/index.js';

test('₹1000 provider price plus 20% is ₹1200 total', () => {
  const quote = quoteWithCommission(100_000n);
  assert.equal(quote.commissionPaise, 20_000n);
  assert.equal(quote.customerTotalPaise, 120_000n);
});

test('booking states cannot be skipped', () => {
  assert.equal(canTransitionBooking('requested', 'accepted'), true);
  assert.equal(canTransitionBooking('requested', 'paid'), false);
  assert.equal(canTransitionBooking('confirmed', 'released'), true);
});

test('simulation payout requires checker approval and is deterministic', async () => {
  const provider = new SimulationPaymentProvider();
  await assert.rejects(() => provider.createPayout({amountPaise:100_000n,currency:'INR',beneficiaryReference:'sim_beneficiary',idempotencyKey:'same',approvedByDistinctChecker:false}));
  const first = await provider.createPayout({amountPaise:100_000n,currency:'INR',beneficiaryReference:'sim_beneficiary',idempotencyKey:'same',approvedByDistinctChecker:true});
  const second = await provider.createPayout({amountPaise:100_000n,currency:'INR',beneficiaryReference:'sim_beneficiary',idempotencyKey:'same',approvedByDistinctChecker:true});
  assert.equal(first.externalReference, second.externalReference);
  assert.equal(first.simulated, true);
});
