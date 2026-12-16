import { NextRequest } from "next/server";
import { managedContext, verifiedFactor } from "../managed";
import {
  authEvent,
  exchange,
  googleRole,
  grantGoogle,
  isManagementRole,
  managementSeed,
  mfaCookie,
  mfaLifetime,
  newMfaGrant,
  recoveryCookie,
  recoveryVerifierCookie,
  seal,
  setCookie,
  status,
  unseal,
  verifierCookie,
  withToken,
  type Flow,
} from "../flow";

export async function GET(req: NextRequest) {
  const cookie =
    req.nextUrl.pathname === "/auth/recovery"
      ? recoveryVerifierCookie
      : verifierCookie;
  const flow = unseal<Flow>(req.cookies.get(cookie)?.value, cookie);
  const result = (name: string, management = flow?.management) => {
    const response = status(name, management);
    setCookie(response, cookie, "", 0);
    return response;
  };

  const providerError = req.nextUrl.searchParams.get("error");
  if (providerError) {
    authEvent(
      "provider_callback",
      req.nextUrl.searchParams.get("error_code") || providerError,
    );
    return result(
      providerError === "access_denied" ? "cancelled" : "unavailable",
    );
  }
  if (!flow) {
    authEvent("callback", "missing_verifier");
    return result("expired");
  }
  let exchangeResult;
  try {
    exchangeResult = await exchange(
      req.nextUrl.searchParams.get("code") || "",
      flow.verifier,
    );
  } catch {
    return result("expired");
  }
  const { token, type } = exchangeResult;
  if (flow.action === "recovery") {
    if (type !== "recovery") return result("invalid");
    const response = result("reset");
    setCookie(
      response,
      recoveryCookie,
      seal({ token, expires: Date.now() + mfaLifetime * 1000 }, recoveryCookie),
      mfaLifetime,
    );
    return response;
  }

  if (type === "recovery") return result("invalid");
  try {
    const managed = await managedContext(token, true);
    if (managed?.status === "approved") {
      const factorId = await verifiedFactor(token);
      const response = result("otp", true);
      setCookie(
        response,
        mfaCookie,
        newMfaGrant("google", managed.role, token, {
          subject: managed.subject,
          factorId,
          enroll: !factorId,
        }),
        mfaLifetime,
      );
      return response;
    }
    if (managed)
      return result(managed.status === "pending" ? "approval" : "denied", true);
    const role = await googleRole(token, flow.management);
    if (role === "pending") return result("approval", true);
    if (isManagementRole(role)) {
      if (!managementSeed(role)) {
        await withToken().auth.admin.signOut(token, "local");
        return result("mfa-setup", true);
      }
      const response = result("otp", true);
      setCookie(
        response,
        mfaCookie,
        newMfaGrant("google", role, token),
        mfaLifetime,
      );
      return response;
    }
    if (role !== "client" && role !== "provider") return result("denied");
    await grantGoogle(token, false, "", role);
    const response = result("signed-in", false);
    setCookie(response, "ll120_public", token, 3600);
    return response;
  } catch {
    authEvent("google", "workspace_grant_denied");
    return result("denied");
  }
}
