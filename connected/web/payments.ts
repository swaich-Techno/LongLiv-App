import { createHmac, timingSafeEqual } from "node:crypto";

// Ports only. Do not instantiate a live gateway from the prototype.
export type Rail =
  | "Razorpay Gateway"
  | "Razorpay Route"
  | "RazorpayX"
  | "Cashfree Payments"
  | "Cashfree Easy Split"
  | "Cashfree Payouts"
  | "Approved business bank";
export type LockedOrder = Readonly<{
  id: string;
  paise: bigint;
  currency: "INR";
  booking: string;
}>;
export interface SandboxRail {
  readonly rail: Rail;
  readonly sandbox: true;
  createOrder(order: LockedOrder): Promise<{ externalId: string }>;
  settle(
    approved: LockedOrder,
    approvalId: string,
  ): Promise<{ externalId: string }>;
  reconcile(
    externalId: string,
  ): Promise<{ currency: "INR"; paise: bigint; status: string }>;
}

// Supply exact raw request bytes, before JSON parsing. No webhook route is enabled.
export function verifyPaymentSignature(
  kind: "Razorpay" | "Cashfree",
  raw: Buffer,
  signature: string,
  secret: string,
  timestamp = "",
  now = Date.now(),
) {
  if (!secret || !signature) return false;
  if (
    kind === "Cashfree" &&
    (!/^\d{13}$/.test(timestamp) || Math.abs(now - Number(timestamp)) > 300000)
  )
    return false;
  const mac = createHmac("sha256", secret);
  if (kind === "Cashfree") mac.update(timestamp);
  const expected = Buffer.from(
    mac.update(raw).digest(kind === "Cashfree" ? "base64" : "hex"),
  );
  const actual = Buffer.from(signature);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
export function reconcile(
  expected: LockedOrder,
  actual: { paise: bigint; currency: string },
) {
  if (actual.currency !== expected.currency) throw Error("Currency mismatch");
  return actual.paise - expected.paise;
}
