import { codeFromAndroidHandoff } from "../auth/android/handoff";
import {
  exchange,
  grantGoogle,
  googleRole,
  isManagementRole,
  authEvent,
  managementSeed,
  mfaCookie,
  mfaLifetime,
  newMfaGrant,
  origin as pilotOrigin,
  pendingCookie,
  recoveryCookie,
  recover,
  seal,
  setCookie,
  startGoogle,
  unseal,
  withToken,
  type ManagedFactor,
  type PendingGrant,
} from "../auth/flow";
import {
  enrollFactor,
  managedContext,
  managedMessage,
  verifiedFactor,
  verifyManagedFactor,
} from "../auth/managed";
import { authLimit, retryMessage } from "../auth/limits";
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
  const throttled = (wait: number) =>
    NextResponse.json(
      { error: retryMessage(wait) },
      {
        status: 429,
        headers: { "Cache-Control": "no-store", "Retry-After": String(wait) },
      },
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
      const res = NextResponse.json(native ? { ...body, token: jwt } : body, {
        headers: { "Cache-Control": "no-store" },
      });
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
    const requiresMfa = (
      method: PendingGrant["method"],
      role: PendingGrant["role"],
      jwt: string,
      managed?: ManagedFactor,
    ) => {
      if (!managed && !managementSeed(role))
        return fail(
          "Authenticator setup is unavailable. Contact your administrator.",
          403,
        );
      if (native && managed && !managed.factorId)
        return fail(
          "Finish authenticator setup on the LL Management website first.",
          403,
        );
      const challenge = newMfaGrant(method, role, jwt, managed);
      const response = NextResponse.json(
        native
          ? { mfaRequired: true, challenge }
          : { mfaRequired: true, setupRequired: !!managed?.enroll },
        {
          headers: { "Cache-Control": "no-store" },
        },
      );
      if (!native) setCookie(response, mfaCookie, challenge, mfaLifetime);
      return response;
    };
    const passwordGrant = (jwt: string, step: number | null) =>
      client(key, jwt).rpc(`${scope}_authorize_session`, {
        proof: gateway,
        factor_step: step,
        management: management === true,
      });
    if (isPilot && management === true && op === "mfa_status" && !native) {
      const grant = unseal<PendingGrant>(
        req.cookies.get(mfaCookie)?.value,
        mfaCookie,
      );
      return NextResponse.json(
        {
          mfaRequired:
            !!grant && (!!grant.managed || !!managementSeed(grant.role)),
          setupRequired: !!grant?.managed?.enroll && !grant.managed.factorId,
        },
        {
          headers: { "Cache-Control": "no-store" },
        },
      );
    }
    if (isPilot && management === true && op === "mfa_cancel" && !native) {
      const response = NextResponse.json(
        { mfaRequired: false },
        { headers: { "Cache-Control": "no-store" } },
      );
      setCookie(response, mfaCookie, "", 0);
      return response;
    }
    if (isPilot && management === true && op === "mfa_enroll" && !native) {
      const grant = unseal<PendingGrant>(
        req.cookies.get(mfaCookie)?.value,
        mfaCookie,
      );
      if (!grant?.managed?.enroll || grant.managed.factorId)
        return fail(
          "Sign in again with a verified invitation to set up your authenticator.",
          403,
        );
      const wait = await authLimit(req, "factor", grant.managed.subject);
      if (wait > 0) return throttled(wait);
      try {
        const enrollment = await enrollFactor(grant.token);
        const response = NextResponse.json(
          { enrollment: { qrCode: enrollment.qrCode } },
          {
            headers: { "Cache-Control": "no-store" },
          },
        );
        grant.managed.factorId = enrollment.id;
        setCookie(
          response,
          mfaCookie,
          seal(grant, mfaCookie),
          Math.max(1, Math.ceil((grant.expires - Date.now()) / 1000)),
        );
        return response;
      } catch {
        return fail(
          "Authenticator setup is temporarily unavailable. Start again from Google sign-in.",
          400,
        );
      }
    }
    if (isPilot && management === true && op === "mfa_verify") {
      const grant = unseal<PendingGrant>(
        native === true
          ? String(d.challenge || "")
          : req.cookies.get(mfaCookie)?.value,
        mfaCookie,
      );
      if (
        !grant ||
        !isManagementRole(grant.role) ||
        (!grant.managed && !managementSeed(grant.role))
      )
        return fail("Verification expired or unavailable. Sign in again.", 403);
      const subject = grant.managed?.subject ?? grant.role;
      const wait = await authLimit(req, "factor", subject);
      if (wait > 0) return throttled(wait);
      const otp = String(d.otp || "").trim();
      if (grant.managed) {
        if (!grant.managed.factorId)
          return fail("Set up your authenticator first.", 400);
        try {
          const verified = await verifyManagedFactor(
            grant.token,
            grant.managed.factorId,
            otp,
          );
          const response = session(verified.token, verified.data);
          setCookie(response, mfaCookie, "", 0);
          await authLimit(req, "factor", subject, true).catch(() => undefined);
          return response;
        } catch (error) {
          return fail(
            error instanceof Error
              ? error.message
              : "Management verification failed.",
            401,
          );
        }
      }
      const step = validStep(managementSeed(grant.role) ?? "", otp);
      if (step === null) return fail("Check your authenticator code", 401);
      try {
        let data;
        if (grant.method === "google") {
          data = await grantGoogle(grant.token, true, otp);
        } else {
          const authorized = await passwordGrant(grant.token, step);
          if (authorized.error || authorized.data !== true) {
            if (authorized.error?.message === "Use a fresh code")
              return fail("Wait for the next authenticator code.", 401);
            return fail(
              "Verification expired or unavailable. Sign in again.",
              403,
            );
          }
          const read = await client(key, grant.token).rpc(`${scope}_read`);
          if (read.error || !isManagementRole(read.data?.me?.role))
            return fail("Management workspace unavailable.", 403);
          data = read.data;
        }
        const response = session(grant.token, data);
        setCookie(response, mfaCookie, "", 0);
        await authLimit(req, "factor", grant.role, true).catch(() => undefined);
        return response;
      } catch (error) {
        if (
          error instanceof Error &&
          error.message === "Wait for the next authenticator code."
        )
          return fail(error.message, 401);
        return fail("Verification expired or unavailable. Sign in again.", 403);
      }
    }
    if (isPilot && op === "oauth_native_begin" && native === true) {
      const wait = await authLimit(req, "google_start");
      if (wait > 0) return throttled(wait);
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
      const wait = await authLimit(req, "google_finish");
      if (wait > 0) return throttled(wait);
      const panel = management === true ? "management" : "assist";
      const code =
        d.handoff === undefined
          ? d.code
          : typeof d.handoff === "string" && d.code === undefined
            ? codeFromAndroidHandoff(panel, d.handoff)
            : null;
      if (
        op === "oauth_native_finish" &&
        (typeof code !== "string" ||
          typeof d.verifier !== "string" ||
          !d.verifier)
      )
        return fail(
          "This return link expired or belongs to the other LongLiv app. Start again in the app.",
          400,
        );
      try {
        const staged =
          op === "oauth_otp"
            ? unseal<{ token: string; expires: number }>(
                req.cookies.get(pendingCookie)?.value,
                pendingCookie,
              )
            : await exchange(code, d.verifier);
        if (
          !staged ||
          !staged.token ||
          ("type" in staged && staged.type === "recovery")
        )
          return fail("Start Google sign-in again", 401);
        const member = await managedContext(
          staged.token,
          op === "oauth_native_finish",
        );
        if (member?.status === "approved") {
          if (management !== true)
            return fail("Sign in with LL Management.", 403);
          const factorId = await verifiedFactor(staged.token);
          return requiresMfa("google", member.role, staged.token, {
            subject: member.subject,
            factorId,
          });
        }
        if (member) return fail(managedMessage(member.status), 403);
        const role = await googleRole(staged.token, management === true);
        if (role === "pending")
          return fail(
            "Google identity submitted. Wait for Super Admin approval.",
            403,
          );
        if (role === "denied")
          return fail("This Google identity cannot access LongLiv.", 403);
        if (isManagementRole(role) !== (management === true))
          return fail(
            isManagementRole(role)
              ? "Sign in with LL Management."
              : "Sign in with LongLiv Assist.",
            403,
          );
        if (
          op === "oauth_native_finish" &&
          isManagementRole(role) &&
          d.otp === undefined
        ) {
          if (!managementSeed(role))
            await auth.admin.signOut(staged.token, "local");
          return requiresMfa("google", role, staged.token);
        }
        const data = await grantGoogle(
          staged.token,
          management === true,
          String(d.otp || "").trim(),
          role,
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
    const sendEmailCode = isPilot && op === "email_send";
    const verifyEmailCode = isPilot && op === "email_verify";
    if (
      sendEmailCode ||
      verifyEmailCode ||
      ["login", "register", "reset"].includes(op)
    ) {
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
      const recoveryNotice = () =>
        NextResponse.json(
          {
            notice: "If an eligible account exists, a reset link will be sent.",
          },
          { headers: { "Cache-Control": "no-store" } },
        );
      const operation = sendEmailCode
        ? "email_send"
        : verifyEmailCode
          ? "email_verify"
          : op === "login"
            ? "password"
            : op === "register"
              ? "signup"
              : "recovery";
      const limitLogin = async (successful = false) => {
        if (isPilot) return authLimit(req, operation, email, successful);
        const { data, error } = await admin.rpc(`${scope}_gateway_limit`, {
          proof: gateway,
          keys,
          success: successful,
        });
        if (error || typeof data !== "number")
          throw new Error("Login protection unavailable");
        return data;
      };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
        return op === "reset"
          ? recoveryNotice()
          : fail("Enter a valid email address");
      let wait;
      try {
        wait = await limitLogin();
      } catch {
        return fail("Login protection unavailable", 503);
      }
      if (wait > 0) {
        authEvent(operation, "gateway_throttled");
        return op === "reset" ? recoveryNotice() : throttled(wait);
      }
      if (sendEmailCode) {
        const invited =
          management === true
            ? await admin.rpc("ll130_invited", {
                proof: gateway,
                address: email,
              })
            : null;
        if (invited?.error)
          return fail("Email codes are temporarily unavailable.", 503);
        if (!management || invited?.data === true) {
          const { error } = await auth.signInWithOtp({
            email,
            options: { shouldCreateUser: invited?.data === true },
          });
          if (error) authEvent("email_send", error.code);
        }
        return NextResponse.json(
          { codeSent: true },
          { headers: { "Cache-Control": "no-store" } },
        );
      }
      if (op === "register") {
        if (
          management ||
          !["client", "provider"].includes(workspace) ||
          password.length < 12 ||
          password.length > 128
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
        if (error) authEvent("signup", error.code);
        return error
          ? fail(
              error.code === "over_email_send_rate_limit"
                ? "Verification email is temporarily limited. Try again later."
                : "Please check registration details.",
            )
          : NextResponse.json({
              notice: "Check your email to verify your account.",
            });
      }
      if (op === "reset") {
        const res = recoveryNotice();
        if (isPilot) await recover(email, management === true, res);
        else await auth.resetPasswordForEmail(email, { redirectTo: redirect });
        return res;
      }
      if (verifyEmailCode && !/^[0-9]{6}$/.test(String(d.emailCode ?? "")))
        return fail("Enter the six-digit email code.");
      const { data, error: bad } = verifyEmailCode
        ? await auth.verifyOtp({
            email,
            token: String(d.emailCode),
            type: "email",
          })
        : await auth.signInWithPassword({ email, password });
      if (bad || !data.session) {
        authEvent(operation, bad?.code);
        if (verifyEmailCode)
          return fail("Check the email code or request a new one.", 401);
        return fail("Check email, verification and password", 401);
      }
      jwt = data.session.access_token;
      await limitLogin(true).catch(() => undefined);
      {
        const member =
          isPilot && management === true
            ? await managedContext(jwt, false)
            : null;
        if (member?.status === "approved") {
          const factorId = await verifiedFactor(jwt);
          if (!factorId && !verifyEmailCode)
            return fail(
              "Use an email code or Google on the website to set up your authenticator.",
              403,
            );
          return requiresMfa("password", member.role, jwt, {
            subject: member.subject,
            factorId,
            enroll: !factorId,
          });
        }
        if (member) return fail(managedMessage(member.status), 403);
        const seat = data.user.app_metadata?.prototype_v11;
        const partner = isManagementRole(seat);
        if (
          isPilot &&
          management === true &&
          partner &&
          (verifyEmailCode || d.otp === undefined)
        ) {
          if (!managementSeed(seat)) await auth.signOut({ scope: "local" });

          return requiresMfa("password", seat, jwt);
        }
        const step = partner
          ? validStep(managementSeed(seat) ?? "", String(d.otp ?? "").trim())
          : null;
        if (partner !== (management === true) || (partner && step === null)) {
          await auth.signOut({ scope: "local" });
          return fail("Check workspace, password and authenticator code.", 401);
        }
        // Use only the freshly issued password grant, never a supplied bearer/cookie.
        const grant = await passwordGrant(jwt, step);
        if (grant.error || grant.data !== true) {
          await auth.signOut({ scope: "local" });
          if (grant.error?.message === "Use a fresh code")
            return fail("Wait for the next authenticator code.", 401);
          return fail(
            "Session denied. Check account status and verification.",
            403,
          );
        }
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
    if (op === "login" || verifyEmailCode) return session(jwt, data);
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
              filter: "recipient=eq." + data.me.id,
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
