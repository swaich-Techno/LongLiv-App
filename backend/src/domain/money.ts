export const INR = 'INR' as const;
export type Currency = typeof INR;

export function assertPaise(value: bigint, label = 'amount'): bigint {
  if (value <= 0n) throw new RangeError(`${label} must be positive integer paise`);
  return value;
}

export interface ServiceQuote {
  providerPricePaise: bigint;
  commissionPaise: bigint;
  customerTotalPaise: bigint;
  commissionBps: number;
  currency: Currency;
}

export function quoteWithCommission(providerPricePaise: bigint, commissionBps = 2_000): ServiceQuote {
  assertPaise(providerPricePaise, 'providerPricePaise');
  if (!Number.isInteger(commissionBps) || commissionBps < 0 || commissionBps > 10_000) {
    throw new RangeError('commissionBps must be an integer from 0 to 10000');
  }
  const commissionPaise = (providerPricePaise * BigInt(commissionBps) + 5_000n) / 10_000n;
  return {
    providerPricePaise,
    commissionPaise,
    customerTotalPaise: providerPricePaise + commissionPaise,
    commissionBps,
    currency: INR,
  };
}

export function paiseToDisplay(value: bigint): string {
  const sign = value < 0n ? '-' : '';
  const absolute = value < 0n ? -value : value;
  return `${sign}₹${absolute / 100n}.${(absolute % 100n).toString().padStart(2, '0')}`;
}
