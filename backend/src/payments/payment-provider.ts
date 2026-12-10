export interface CapturePaymentRequest {
  amountPaise: bigint;
  currency: 'INR';
  idempotencyKey: string;
}

export interface CreatePayoutRequest {
  amountPaise: bigint;
  currency: 'INR';
  beneficiaryReference: string;
  idempotencyKey: string;
  approvedByDistinctChecker: boolean;
}

export interface ProviderResult {
  provider: string;
  externalReference: string;
  state: 'captured' | 'paid';
  simulated: boolean;
  amountPaise: bigint;
  currency: 'INR';
}

export interface PaymentProvider {
  capture(request: CapturePaymentRequest): Promise<ProviderResult>;
  createPayout(request: CreatePayoutRequest): Promise<ProviderResult>;
}
