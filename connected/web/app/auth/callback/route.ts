import { NextRequest } from "next/server";
import {
  exchange,
  googleRole,
  grantGoogle,
  pendingCookie,
  recoveryCookie,
  seal,
  setCookie,
  status,
  unseal,
  verifierCookie,
  type Flow,
} from "../flow";

export async function GET(req: NextRequest) {
  const flow = unseal<Flow>(
    req.cookies.get(verifierCookie)?.value,
    verifierCookie,
  );
  const result = (name: string) => {
    const res = status(name, flow?.management);
    setCookie(res, verifierCookie, "", 0);
    return res;
  };
  if (!flow || req.nextUrl.searchParams.has("error"))
    return result("cancelled");
  try {
    const code = req.nextUrl.searchParams.get("code") || "";
    const { token, type } = await exchange(code, flow.verifier);
    if (flow.action === "recovery") {
      if (type !== "recovery") return result("invalid");
      const res = result("reset");
      setCookie(
        res,
        recoveryCookie,
        seal({ token, expires: Date.now() + 300000 }, recoveryCookie),
        300,
      );
      return res;
    }
    if (type === "recovery") return result("invalid");
    if (flow.management) {
      const role = await googleRole(token, true);
      if (role === "pending") return result("approval");
      if (!["admin", "super"].includes(role)) return result("denied");
      const res = result("otp");
      setCookie(
        res,
        pendingCookie,
        seal({ token, expires: Date.now() + 300000 }, pendingCookie),
        300,
      );
      return res;
    }
    await grantGoogle(token, false, "");
    const res = result("signed-in");
    setCookie(res, "ll120_public", token, 3600);
    return res;
  } catch {
    return result("denied");
  }
}
