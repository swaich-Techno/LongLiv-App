import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createHmac } from "node:crypto";
import { answer } from "../skills";

export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_ANON_KEY,
    gateway = process.env.LONGLIV_LIMIT_KEY,
    secret = gateway || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const fail = (error: string, status = 400) =>
    NextResponse.json({ error }, { status });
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
    const cookie = management ? "ll11_manage" : "ll11_public";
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
    let jwt = token;
    if (["login", "register", "reset"].includes(op)) {
      const email = String(d.email).trim().toLowerCase(),
        password = String(d.password);
      const ip = process.env.VERCEL
        ? req.headers.get("x-real-ip") || "unknown"
        : "private-loopback";
      const hash = (s: string) =>
        createHmac("sha256", secret).update(s).digest("hex");
      const admin = client(gateway ? key : secret);
      const keys = [
        hash("account:" + email),
        hash("pair:" + ip + ":" + email),
        hash("network:" + ip),
      ];
      const { data: wait, error } = gateway
        ? await admin.rpc("ll11_gateway_limit", {
            proof: gateway,
            keys,
            success: false,
          })
        : await admin.rpc("ll11_limit", { keys });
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
            data: { workspace, cohort: "practical11" },
            emailRedirectTo: "https://longliv-assist-v11.vercel.app/",
          },
        });
        return error
          ? fail(error.message)
          : NextResponse.json({
              notice: "Check your email to verify your account.",
            });
      }
      if (op === "reset") {
        const { error } = await auth.resetPasswordForEmail(email, {
          redirectTo: "https://longliv-assist-v11.vercel.app/",
        });
        return error
          ? fail("Recovery unavailable")
          : NextResponse.json({ notice: "Check your email for a reset link." });
      }
      const { data, error: bad } = await auth.signInWithPassword({
        email,
        password,
      });
      if (bad || !data.session)
        return fail("Check email, verification and password", 401);
      jwt = data.session.access_token;
      if (gateway) {
        // Use only the freshly issued password grant, never a supplied bearer/cookie.
        const grant = await client(key, data.session.access_token).rpc(
          "ll11_authorize_session",
          { proof: gateway },
        );
        if (grant.error || grant.data !== true) {
          await auth.signOut({ scope: "local" });
          return fail("Session authorization unavailable", 503);
        }
        await admin.rpc("ll11_gateway_limit", {
          proof: gateway,
          keys,
          success: true,
        });
      } else
        await admin.rpc("ll11_success", {
          account: keys[0],
          pair: keys[1],
          network: keys[2],
        });
    }
    if (!jwt) return fail("Sign in to continue", 401);
    const {
      data: { user },
      error: invalid,
    } = await auth.getUser(jwt);
    if (invalid || !user) return fail("Session expired. Sign in again.", 401);
    const db = client(key, jwt);
    if (op === "password") {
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
    if (op === "logout") {
      await db.rpc("ll11_action", { op: "offline", d: {} });
      const signedOut = await auth.admin.signOut(jwt, "local");
      if (signedOut.error) return fail("Could not end session", 502);
      return session("", {});
    }
    if (op === "login" && management) {
      const claim = await db.rpc("ll11_claim_invitation");
      if (claim.error) return fail("Invitation unavailable", 403);
    }
    const read = () => db.rpc("ll11_read");
    const { data, error } = await read();
    if (error || !data) return fail(error?.message || "Access denied", 403);
    if (Boolean(management) !== ["admin", "super"].includes(data.me.role))
      return fail("Wrong workspace", 403);
    if (op === "login") return session(jwt, data);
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
        db.channel("alerts-" + user.id)
          .on(
            "postgres_changes",
            {
              schema: "public",
              table: "ll11_notifications",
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
    const action = await db.rpc("ll11_action", { op, d });
    if (action.error) {
      if (action.error.code === "23505")
        return fail("Duplicate request or reference. Check history.");
      if (action.error.code === "23514")
        return fail("Check the entered values.");
      return fail(action.error.message);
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
