import { isAuthorized, unauthorized } from './_auth.js';
import { SimulationPaymentProvider } from '../lib/payment-provider.js';

const paymentProvider = new SimulationPaymentProvider();

export default async function POST(request: Request): Promise<Response> {
  if (!isAuthorized(request)) return unauthorized();
  if (request.method !== 'POST') return Response.json({error:'method_not_allowed'},{status:405,headers:{Allow:'POST'}});
  try {
    const body = await request.json() as Record<string, unknown>;
    if (typeof body.amountPaise !== 'number' || !Number.isSafeInteger(body.amountPaise)) throw new Error('amountPaise must be a safe integer');
    if (typeof body.beneficiaryReference !== 'string' || typeof body.idempotencyKey !== 'string') throw new Error('beneficiaryReference and idempotencyKey are required');
    const result = await paymentProvider.createPayout({
      amountPaise: BigInt(body.amountPaise),
      beneficiaryReference: body.beneficiaryReference,
      idempotencyKey: body.idempotencyKey,
      approvedByDistinctChecker: body.approvedByDistinctChecker === true,
    });
    return Response.json({...result,amountPaise:Number(result.amountPaise)});
  } catch (error) {
    console.error('simulation payout rejected', {message:error instanceof Error ? error.message : 'unknown'});
    return Response.json({error:'invalid_request',message:error instanceof Error ? error.message : 'unknown error'},{status:400});
  }
}
