import { createClient } from "@supabase/supabase-js";
import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from "node:crypto";
import { NextResponse } from "next/server";
import { validStep } from "../api/totp";

export const origin = "https://longliv-assist-v12.vercel.app";
export const callback = origin + "/auth/callback";
export const verifierCookie = "__Host-ll120_flow";
export const recoveryVerifierCookie = "__Host-ll120_recovery_flow";

export function authEvent(operation: string, code: unknown) {
  const category =
    typeof code === "string" && /^[a-z0-9_]{1,60}$/.test(code)
      ? code
      : "unknown";
  console.info("longliv_auth", operation, category);
}
export const pendingCookie = "__Host-ll120_google";
export const mfaCookie = "__Host-ll120_mfa";
export const mfaLifetime = 300;

export type ManagementRole = "admin" | "super";
export type ManagedFactor = {
  subject: string;
  factorId?: string;
  enroll?: boolean;
};
export type PendingGrant = {
  method: "password" | "google";
  role: ManagementRole;
  token: string;
  expires: number;
  managed?: ManagedFactor;
};

export function isManagementRole(role: unknown): role is ManagementRole {
  return role === "admin" || role === "super";
}

export function managementSeed(role: ManagementRole) {
  try {
    const value = JSON.parse(process.env.LONG_LIV_FACTORS || "{}")?.[role];
    return typeof value === "string" && /^[A-Z2-7]{32}$/.test(value)
      ? value
      : null;
  } catch {
    return null;
  }
}

export function newMfaGrant(
  method: PendingGrant["method"],
  role: ManagementRole,
  token: string,
  managed?: ManagedFactor,
) {
  const grant: PendingGrant = {
    method,
    role,
    token,
    managed,
    expires:
      Date.now() +
      (method === "password" && !managed ? 110 : mfaLifetime) * 1000,
  };
  return seal(grant, mfaCookie);
}
export const recoveryCookie = "__Host-ll120_recovery";
const verifierKey = "ll120-pkce-code-verifier";

type Flow = {
  verifier: string;
  management: boolean;
  action: "google" | "recovery";
  expires: number;
};

export function settings() {
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_ANON_KEY,
    proof = process.env.LONGLIV_LIMIT_KEY;
  if (process.env.LONGLIV_SCOPE !== "120" || !url || !key || !proof)
    throw new Error("Authentication unavailable");
  return { url, key, proof };
}

export function pkce(verifier?: string) {
  const { url, key } = settings();
  const storage = new Map<string, string>();
  if (verifier) storage.set(verifierKey, verifier);
  const sdk = createClient(url, key, {
    auth: {
      flowType: "pkce",
      storageKey: "ll120-pkce",
      detectSessionInUrl: false,
      autoRefreshToken: false,
      persistSession: true,
      storage: {
        getItem: (k) => storage.get(k) ?? null,
        setItem: (k, v) => {
          storage.set(k, v);
        },
        removeItem: (k) => {
          storage.delete(k);
        },
      },
    },
  });
  return { sdk, verifier: () => storage.get(verifierKey) };
}
export function withToken(token?: string) {
  const { url, key } = settings();
  return createClient(url, key, {
    auth: {
      persistSession: false,
      detectSessionInUrl: false,
      autoRefreshToken: false,
    },
    global: token ? { headers: { Authorization: "Bearer " + token } } : {},
  });
}

function cookieKey() {
  return createHmac("sha256", settings().proof)
    .update("longliv-v120-oauth-cookie")
    .digest();
}

export function seal(
  value: Flow | PendingGrant | { token: string; expires: number },
  type: string,
) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", cookieKey(), iv);
  cipher.setAAD(Buffer.from(type));
  return Buffer.concat([
    iv,
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString("base64url");
}
export function unseal<T extends { expires: number }>(
  raw: string | undefined,
  type: string,
): T | null {
  if (!raw || raw.length > 4096) return null;
  try {
    const bytes = Buffer.from(raw, "base64url");
    const cipher = createDecipheriv(
      "aes-256-gcm",
      cookieKey(),
      bytes.subarray(0, 12),
    );
    cipher.setAAD(Buffer.from(type));
    cipher.setAuthTag(bytes.subarray(-16));
    const data = JSON.parse(
      Buffer.concat([
        cipher.update(bytes.subarray(12, -16)),
        cipher.final(),
      ]).toString("utf8"),
    );
    return data.expires > Date.now() ? data : null;
  } catch {
    return null;
  }
}
export function setCookie(
  res: NextResponse,
  name: string,
  value: string,
  seconds: number,
) {
  res.cookies.set(name, value, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: seconds,
  });
}

export function status(name: string, management = false) {
  const path = management ? "/management" : "/";
  const res = NextResponse.redirect(
    new URL(path + "?auth=" + encodeURIComponent(name), origin),
    303,
  );
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}

export async function startGoogle(redirectTo: string) {
  const flow = pkce();
  const { data, error } = await flow.sdk.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      queryParams: { prompt: "select_account" },
    },
  });
  const verifier = flow.verifier();
  if (error || !data.url || !verifier)
    throw new Error("Google sign-in unavailable");
  return { url: data.url, verifier };
}

export async function recover(
  email: string,
  management: boolean,
  res: NextResponse,
) {
  const flow = pkce();
  const { error } = await flow.sdk.auth.resetPasswordForEmail(email, {
    redirectTo: origin + "/auth/recovery",
  });
  if (error) authEvent("recovery", error.code);
  // Match the PKCE cookie shape even if the provider refuses to send mail.
  const verifier =
    flow.verifier() ??
    JSON.stringify(randomBytes(56).toString("hex") + "/recovery");
  setCookie(
    res,
    recoveryVerifierCookie,
    seal(
      {
        verifier,
        management,
        action: "recovery",
        expires: Date.now() + 3600000,
      },
      recoveryVerifierCookie,
    ),
    3600,
  );
}

export async function exchange(code: string, verifier: string) {
  if (!/^[A-Za-z0-9_-]{10,250}$/.test(code) || verifier.length > 512)
    throw new Error("Invalid callback");
  const { data, error } =
    await pkce(verifier).sdk.auth.exchangeCodeForSession(code);
  if (error || !data.session) {
    authEvent("code_exchange", error?.code);
    throw new Error("Callback expired");
  }
  return {
    token: data.session.access_token,
    type:
      (data as typeof data & { redirectType?: string }).redirectType ?? null,
  };
}

export async function googleRole(token: string, management: boolean) {
  const db = withToken(token);
  const { data, error } = await db.rpc("ll120_oauth_role", {
    proof: settings().proof,
    management,
  });
  if (error || typeof data !== "string")
    throw new Error("Google account could not be verified");
  return data;
}

export async function grantGoogle(
  token: string,
  management: boolean,
  otp: string,
  knownRole?: string,
) {
  const role = knownRole ?? (await googleRole(token, management));
  if (
    isManagementRole(role) !== management ||
    !["client", "provider", "admin", "super"].includes(role)
  ) {
    throw new Error("Google workspace access requires approval");
  }
  const step = isManagementRole(role)
    ? validStep(managementSeed(role) ?? "", otp)
    : null;
  if (management && step === null)
    throw new Error("Check your authenticator code");
  const db = withToken(token);
  const grant = await db.rpc("ll120_oauth_grant", {
    proof: settings().proof,
    management,
    factor_step: step,
  });
  if (grant.error || grant.data !== true)
    throw new Error(
      grant.error?.message === "Use a fresh code"
        ? "Wait for the next authenticator code."
        : "Google session could not be approved",
    );
  const read = await db.rpc("ll120_read");
  if (read.error || !read.data) throw new Error("Workspace unavailable");
  return read.data;
}

export type { Flow };
