import { NextRequest, NextResponse } from "next/server";
import { origin, setCookie, status } from "../flow";
import {
  androidHandoff,
  androidPanels,
  codeFromAndroidHandoff,
  handoffMaxAge,
  type AndroidPanel,
} from "./handoff";

const headers = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};

const cookieName = (panel: AndroidPanel) => "__Host-ll120_return_" + panel;

export function androidFallback(req: NextRequest, panel: AndroidPanel) {
  if (req.nextUrl.searchParams.has("error"))
    return status("cancelled", androidPanels[panel].management);
  const code = req.nextUrl.searchParams.get("code");
  const ticket = code && androidHandoff(panel, code);
  if (!ticket) return status("app-link", androidPanels[panel].management);

  // The return page has a clean URL. Its cookie carries an encrypted code
  // which can still be exchanged only with the verifier held by the app.
  const response = NextResponse.redirect(
    origin + "/auth/android/" + panel + "/return",
    { status: 303, headers },
  );
  setCookie(response, cookieName(panel), ticket, handoffMaxAge);
  return response;
}

export function androidReturn(req: NextRequest, panel: AndroidPanel) {
  const app = androidPanels[panel];
  const ticket = req.cookies.get(cookieName(panel))?.value ?? "";
  if (!codeFromAndroidHandoff(panel, ticket))
    return status("app-link", app.management);

  const destination = "oauth/return?handoff=" + ticket;
  const intent =
    "intent://" +
    destination +
    "#Intent;scheme=" +
    app.packageName +
    ";package=" +
    app.packageName +
    ";end";
  const direct = app.packageName + "://" + destination;
  const webSignIn = app.management ? "/management" : "/?auth=app-link";
  return new NextResponse(
    `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Return to ${app.name}</title>
<style>
 body { margin: 0; color: #23332d; background: #faf9f5; font: 1rem/1.6 system-ui, sans-serif; }
 main { max-width: 32rem; margin: 8vh auto; padding: 1.4rem; }
 h1 { color: #16483e; margin: 0; line-height: 1.2; }
 a { color: #16483e; display: block; width: fit-content; margin: 1rem 0; }
 a:focus-visible { outline: 3px solid #26745f; outline-offset: 4px; }
 .primary { color: white; background: #16483e; padding: .65rem 1rem; border-radius: .45rem; text-decoration: none; }
</style></head>
<body><main><h1>Return to ${app.name}</h1>
<p>Open the app on this device to continue signing in. This return link expires in three minutes.</p>
<a class="primary" rel="noreferrer" href="${intent}">Open ${app.name}</a>
<a rel="noreferrer" href="${direct}">Try opening the app directly</a>
<a href="${webSignIn}">Sign in on the website</a>
</main></body></html>`,
    {
      headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
    },
  );
}
