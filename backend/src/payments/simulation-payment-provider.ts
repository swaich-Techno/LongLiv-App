import { createHash } from 'node:crypto';
import { assertPaise } from '../domain/money.js';
import type { CapturePaymentRequest, CreatePayoutRequest, PaymentProvider, ProviderResult } from './payment-provider.js';

function reference(prefix: string, idempotencyKey: string): string {
  if (!idempotencyKey.trim()) throw new Error('idempotencyKey is required');
  return `${prefix}_${createHash('sha256').update(idempotencyKey).digest('hex').slice(0, 24)}`;
}

export class SimulationPaymentProvider implements PaymentProvider {
  readonly name = 'simulation';

  async capture(request: CapturePaymentRequest): Promise<ProviderResult> {
    assertPaise(request.amountPaise);
    return {
      provider: this.name,
      externalReference: reference('sim_pay', request.idempotencyKey),
      state: 'captured',
      simulated: true,
      amountPaise: request.amountPaise,
      currency: request.currency,
    };
  }

  async createPayout(request: CreatePayoutRequest): Promise<ProviderResult> {
    assertPaise(request.amountPaise);
    if (!request.approvedByDistinctChecker) throw new Error('maker-checker approval is required');
    if (!request.beneficiaryReference.trim()) throw new Error('beneficiaryReference is required');
    return {
      provider: this.name,
      externalReference: reference('sim_payout', request.idempotencyKey),
      state: 'paid',
      simulated: true,
      amountPaise: request.amountPaise,
      currency: request.currency,
    };
  }
}
