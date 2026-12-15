import { NextRequest } from "next/server";
import {
  exchange,
  googleRole,
  grantGoogle,
  isManagementRole,
  managementSeed,
  mfaCookie,
  mfaLifetime,
  newMfaGrant,
  recoveryCookie,
  seal,
  setCookie,
  status,
  unseal,
  verifierCookie,
  withToken,
  type Flow,
} from "../flow";

export async function GET(req: NextRequest) {
  const flow = unseal<Flow>(
    req.cookies.get(verifierCookie)?.value,
    verifierCookie,
  );
  const result = (name: string, management = flow?.management) => {
    const response = status(name, management);
    setCookie(response, verifierCookie, "", 0);
    return response;
  };

  const providerError = req.nextUrl.searchParams.get("error");
  if (providerError)
    return result(
      providerError === "access_denied" ? "cancelled" : "unavailable",
    );
  if (!flow) return result("expired");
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
    return result("denied");
  }
}
