import {
  exchange,
  grantGoogle,
  limitGoogle,
  origin as pilotOrigin,
  pendingCookie,
  recoveryCookie,
  recover,
  setCookie,
  startGoogle,
  unseal,
  withToken,
} from "../auth/flow";
import { validStep } from "./totp";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createHmac } from "node:crypto";
import { answer } from "../skills";

export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const isPilot = process.env.LONGLIV_SCOPE === "120";
  const scope = isPilot ? "ll120" : "ll111";
  const redirect = isPilot
    ? "https://longliv-assist-v12.vercel.app/"
    : "https://longliv-assist-v111.vercel.app/";
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_ANON_KEY,
    gateway = process.env.LONGLIV_LIMIT_KEY,
    secret = gateway;
  const fail = (error: string, status = 400) =>
    NextResponse.json(
      { error },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  if (!url || !key || !secret)
    return fail("Staging connection unavailable", 503);
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("Invalid request", 403);
  try {
    const raw = await req.text();
    if (raw.length > 5000) return fail("Request too large");
    const { op, d = {}, workspace, management, native } = JSON.parse(raw);
    const cookie = scope + (management ? "_manage" : "_public");
    const token =
      req.headers.get("authorization")?.replace(/^Bearer /, "") ||
      (!native && req.cookies.get(cookie)?.value);
    const client = (apiKey: string, jwt?: string) =>
      createClient(url, apiKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
        global: jwt ? { headers: { Authorization: "Bearer " + jwt } } : {},
      });
    const auth = client(key).auth;
    const session = (jwt: string, body: object) => {
      const res = NextResponse.json(native ? { ...body, token: jwt } : body);
      if (!native)
        res.cookies.set(cookie, jwt, {
          httpOnly: true,
          secure:
            !!process.env.VERCEL ||
            req.headers.get("x-forwarded-proto") === "https",
          sameSite: "lax",
          path: "/",
          maxAge: jwt ? 3600 : 0,
        });
      return res;
    };
    if (isPilot && op === "oauth_native_begin" && native === true) {
      const wait = await limitGoogle(req, "oauth-start");
      if (wait > 0) return fail("Please wait before trying again", 429);
      const flow = await startGoogle(
        pilotOrigin +
          "/auth/android/" +
          (management === true ? "management" : "assist"),
      );
      return NextResponse.json(flow, {
        headers: { "Cache-Control": "no-store" },
      });
    }
    if (
      isPilot &&
      ((op === "oauth_otp" && management === true && !native) ||
        (op === "oauth_native_finish" && native === true))
    ) {
      const wait = await limitGoogle(req, op);
      if (wait > 0) return fail("Please wait before trying again", 429);
      try {
        const staged =
          op === "oauth_otp"
            ? unseal<{ token: string; expires: number }>(
                req.cookies.get(pendingCookie)?.value,
                pendingCookie,
              )
            : await exchange(String(d.code || ""), String(d.verifier || ""));
        if (
          !staged ||
          !staged.token ||
          ("type" in staged && staged.type === "recovery")
        )
          return fail("Start Google sign-in again", 401);
        const data = await grantGoogle(
          staged.token,
          management === true,
          String(d.otp || "").trim(),
        );
        const res = session(staged.token, data);
        setCookie(res, pendingCookie, "", 0);
        return res;
      } catch (e) {
        return fail(
          e instanceof Error ? e.message : "Google sign-in unavailable",
          403,
        );
      }
    }
    if (isPilot && op === "password" && !native) {
      if (
        typeof d.password !== "string" ||
        d.password.length < 12 ||
        d.password.length > 128
      )
        return fail("Use 12–128 characters");
      const staged = unseal<{ token: string; expires: number }>(
        req.cookies.get(recoveryCookie)?.value,
        recoveryCookie,
      );
      if (!staged)
        return fail("Open a fresh password reset link in this browser", 403);
      const db = withToken(staged.token);
      // The recovery access token belongs only to the email-link recipient.
      const changed = await fetch(url + "/auth/v1/user", {
        method: "PUT",
        headers: {
          Authorization: "Bearer " + staged.token,
          apikey: key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password: d.password }),
      });
      if (!changed.ok) return fail("Invalid or expired recovery link", 403);
      await db.auth.admin.signOut(staged.token, "global");
      const res = session("", { notice: "Password updated. Sign in again." });
      setCookie(res, recoveryCookie, "", 0);
      return res;
    }
    let jwt = token;
    if (["login", "register", "reset"].includes(op)) {
      const email = String(d.email).trim().toLowerCase(),
        password = String(d.password);
      const ip = process.env.VERCEL
        ? req.headers.get("x-real-ip") || "unknown"
        : "private-loopback";
      const hash = (s: string) =>
        createHmac("sha256", secret).update(s).digest("hex");
      const admin = client(key);
      const keys = [
        hash("account:" + email),
        hash("pair:" + ip + ":" + email),
        hash("network:" + ip),
      ];
      const { data: wait, error } = await admin.rpc(`${scope}_gateway_limit`, {
        proof: gateway,
        keys,
        success: false,
      });
      if (error || typeof wait !== "number")
        return fail("Login protection unavailable", 503);
      if (wait > 0)
        return NextResponse.json(
          { error: "Please retry in " + wait + " seconds" },
          { status: 429, headers: { "Retry-After": String(wait) } },
        );
      if (op === "register") {
        if (
          management ||
          !["client", "provider"].includes(workspace) ||
          password.length < 12
        )
          return fail("Use a public workspace and 12+ character password");
        const { error } = await auth.signUp({
          email,
          password,
          options: {
            data: { workspace, cohort: isPilot ? "pilot120" : "acceptance111" },
            emailRedirectTo: redirect,
          },
        });
        return error
          ? fail("Please check registration details.")
          : NextResponse.json({
              notice: "Check your email to verify your account.",
            });
      }
      if (op === "reset") {
        const res = NextResponse.json({
          notice: "If an eligible account exists, a reset link will be sent.",
        });
        if (isPilot) await recover(email, management === true, res);
        else await auth.resetPasswordForEmail(email, { redirectTo: redirect });
        return res;
      }
      const { data, error: bad } = await auth.signInWithPassword({
        email,
        password,
      });
      if (bad || !data.session)
        return fail("Check email, verification and password", 401);
      jwt = data.session.access_token;
      {
        const seat = data.user.app_metadata?.prototype_v11;
        const partner = seat === "admin" || seat === "super";
        const factors = JSON.parse(process.env.LONG_LIV_FACTORS || "{}");
        const step = partner
          ? validStep(factors[seat] || "", String(d.otp ?? "").trim())
          : null;
        if (partner !== (management === true) || (partner && step === null)) {
          await auth.signOut({ scope: "local" });
          return fail("Check workspace, password and authenticator code.", 401);
        }
        // Use only the freshly issued password grant, never a supplied bearer/cookie.
        const grant = await client(key, data.session.access_token).rpc(
          `${scope}_authorize_session`,
          {
            proof: gateway,
            factor_step: step,
            management: management === true,
          },
        );
        if (grant.error || grant.data !== true) {
          await auth.signOut({ scope: "local" });
          if (grant.error?.message === "Use a fresh code")
            return fail("Wait for the next authenticator code.", 401);
          return fail(
            "Session denied. Check account status and verification.",
            403,
          );
        }
        await admin.rpc(`${scope}_gateway_limit`, {
          proof: gateway,
          keys,
          success: true,
        });
      }
    }
    if (!jwt) return fail("Sign in to continue", 401);
    const {
      data: { user },
      error: invalid,
    } = await auth.getUser(jwt);
    if (invalid || !user) return fail("Session expired. Sign in again.", 401);
    const db = client(key, jwt);
    if (op === "password") {
      if (isPilot)
        return fail("Open your emailed reset link in the browser", 403);
      if (d.password?.length < 12) return fail("Use 12+ characters");
      const changed = await fetch(url + "/auth/v1/user", {
        method: "PUT",
        headers: {
          Authorization: "Bearer " + jwt,
          apikey: key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password: d.password }),
      });
      return changed.ok
        ? NextResponse.json({ notice: "Password updated. Sign in again." })
        : fail("Invalid or expired recovery link");
    }
    if (op === "revoke") {
      const revoked = await db.rpc(`${scope}_revoke`);
      if (revoked.error)
        return fail("Session revocation failed. Sign in again.", 403);
      await auth.admin.signOut(jwt, "local");
      return session("", {});
    }
    if (op === "logout") {
      await db.rpc(`${scope}_action`, { op: "offline", d: {} });
      const signedOut = await auth.admin.signOut(jwt, "local");
      if (signedOut.error) return fail("Could not end session", 502);
      return session("", {});
    }
    const read = () => db.rpc(`${scope}_read`);
    const { data, error } = await read();
    if (error || !data) return fail("Session unavailable. Sign in again.", 403);
    if (Boolean(management) !== ["admin", "super"].includes(data.me.role))
      return fail("Wrong workspace", 403);
    if (op === "login") return session(jwt, data);
    if (isPilot && op === "admin_identities") {
      if (data.me.role !== "super") return fail("Super Admin only", 403);
      const result = await db.rpc("ll120_admin_identities");
      return result.error
        ? fail("Admin controls unavailable", 403)
        : NextResponse.json({ identityAdmin: result.data });
    }
    if (isPilot && op === "admin_control") {
      if (data.me.role !== "super") return fail("Super Admin only", 403);
      const result = await db.rpc("ll120_admin_control", {
        target: d.id,
        operation: d.value,
      });
      return result.error
        ? fail(
            result.error.code === "P0001"
              ? result.error.message
              : "Admin update denied.",
            403,
          )
        : NextResponse.json({
            notice: "Management access updated.",
            identityAdmin: (await db.rpc("ll120_admin_identities")).data,
          });
    }
    if (op === "read") return NextResponse.json(data);
    if (op === "assistant") {
      try {
        return NextResponse.json({ reply: answer(data, d.value) });
      } catch {
        return fail("This skill is unavailable for this account", 400);
      }
    }
    if (op === "watch") {
      if (!url.startsWith("https://")) return NextResponse.json({ poll: true });
      await db.realtime.setAuth(jwt);
      const signal = await new Promise<boolean>((resolve) => {
        const timer = setTimeout(() => resolve(false), 20000);
        db.channel("alerts-" + data.me.id)
          .on(
            "postgres_changes",
            {
              schema: "public",
              table: `${scope}_notifications`,
              event: "INSERT",
              filter: "recipient=eq." + user.id,
            },
            () => {
              clearTimeout(timer);
              resolve(true);
            },
          )
          .subscribe();
      });
      await db.removeAllChannels();
      return NextResponse.json({ signal });
    }
    const action = await db.rpc(`${scope}_action`, { op, d });
    if (action.error) {
      if (action.error.code === "23505")
        return fail("Duplicate request or reference. Check history.");
      if (action.error.code === "23514")
        return fail("Check the entered values.");
      return fail(
        action.error.code === "P0001"
          ? action.error.message
          : "Check the form and current booking status.",
      );
    }
    if (op === "disclose") return NextResponse.json(action.data);
    const after = await read();
    return after.error
      ? fail("Refresh to check latest changes")
      : NextResponse.json(after.data);
  } catch {
    return fail("Connection failed or invalid request", 503);
  }
}
