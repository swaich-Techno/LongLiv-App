import { NextRequest, NextResponse } from "next/server";
import {
  callback,
  limitGoogle,
  seal,
  setCookie,
  startGoogle,
  status,
  verifierCookie,
} from "../flow";

export async function POST(req: NextRequest) {
  if (req.headers.get("sec-fetch-site") === "cross-site")
    return status("invalid");
  let management = false;
  try {
    const form = await req.formData();
    management = form.get("workspace") === "management";
    if ((await limitGoogle(req, "oauth-start")) > 0)
      return status("retry", management);
    const flow = await startGoogle(callback);
    const res = NextResponse.redirect(flow.url, 303);
    res.headers.set("Cache-Control", "no-store");
    setCookie(
      res,
      verifierCookie,
      seal(
        {
          verifier: flow.verifier,
          action: "google",
          management,
          expires: Date.now() + 600000,
        },
        verifierCookie,
      ),
      600,
    );
    return res;
  } catch {
    return status("unavailable", management);
  }
}
