import { createHmac } from "node:crypto";
import type { NextRequest } from "next/server";
import { settings, withToken } from "./flow";

type AuthOperation =
  | "email_send"
  | "email_verify"
  | "password"
  | "signup"
  | "recovery"
  | "google_start"
  | "google_finish"
  | "factor";

export function retryMessage(seconds: number) {
  const minutes = Math.ceil(seconds / 60);
  return `Too many attempts. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
}

export async function authLimit(
  req: NextRequest,
  operation: AuthOperation,
  account = "",
  successful = false,
) {
  const ip = process.env.VERCEL
    ? req.headers.get("x-real-ip") || "unknown"
    : "private-loopback";
  const { proof } = settings();
  const hash = (value: string) =>
    createHmac("sha256", proof).update(value).digest("hex");
  const { data, error } = await withToken().rpc("ll120_auth_limit", {
    proof,
    operation,
    account_key: hash(`auth:${operation}:account:${account || ip}`),
    network_key: hash(`auth:${operation}:network:${ip}`),
    legacy_key: operation === "password" ? hash("account:" + account) : null,
    successful,
  });
  if (error || typeof data !== "number")
    throw new Error("Login protection unavailable");
  return data;
}
