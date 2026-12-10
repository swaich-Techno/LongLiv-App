import { createHash } from 'node:crypto';

export interface PayoutRequest {
  amountPaise: bigint;
  beneficiaryReference: string;
  idempotencyKey: string;
  approvedByDistinctChecker: boolean;
}

export interface PayoutResult {
  provider: 'simulation';
  externalReference: string;
  state: 'paid';
  amountPaise: bigint;
  currency: 'INR';
  simulated: true;
}

export interface PaymentProvider {
  createPayout(request: PayoutRequest): Promise<PayoutResult>;
}

export class SimulationPaymentProvider implements PaymentProvider {
  async createPayout(request: PayoutRequest): Promise<PayoutResult> {
    if (request.amountPaise <= 0n) throw new RangeError('amountPaise must be positive');
    if (!request.approvedByDistinctChecker) throw new Error('distinct checker approval is required');
    if (!request.beneficiaryReference.startsWith('sim_')) throw new Error('only synthetic beneficiary references are allowed');
    if (!request.idempotencyKey.trim()) throw new Error('idempotencyKey is required');
    const digest = createHash('sha256').update(request.idempotencyKey).digest('hex').slice(0, 24);
    return {provider:'simulation',externalReference:`sim_payout_${digest}`,state:'paid',amountPaise:request.amountPaise,currency:'INR',simulated:true};
  }
}
