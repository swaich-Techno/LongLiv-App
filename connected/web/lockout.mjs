// Only exercise the dedicated synthetic outsider. Run last to avoid the shared IP window.
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { strict as assert } from "node:assert";
const {
  WEB_ORIGIN: origin,
  SUPABASE_URL: url,
  SUPABASE_ANON_KEY: key,
  PRIVATE_DIR: dir,
} = process.env;
assert(origin === "https://longliv-connected-v1.vercel.app");
assert(url === "https://pwlusueiytnuvzmkfimt.supabase.co");
const { outsider } = JSON.parse(readFileSync(dir + "/users.json"));
const { email, password } = outsider;
assert(/^demo-outsider-[a-f0-9]{14}@longliv\.test$/.test(email));
async function request(op, d = {}, token) {
  return fetch(origin + "/api", {
    method: "POST",
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify({ op, d, native: true, management: false }),
  });
}
for (let i = 1; i <= 5; i++) {
  const res = await request("login", { email, password: "synthetic-wrong" });
  assert.equal(res.status, 401);
  console.log("PASS synthetic failed login", i, res.status);
}
const locked = await request("login", { email, password });
assert.equal(locked.status, 429);
const retry = Number(locked.headers.get("retry-after"));
assert(retry > 0 && retry <= 900);
console.log(
  "PASS valid sixth attempt refused, HTTP 429, retry in",
  retry,
  "seconds",
);
const db = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { data, error } = await db.auth.signInWithPassword({ email, password });
if (error) {
  console.log(
    "Direct Auth status",
    error.status,
    error.code,
    "No direct session issued. Check provider throttling separately.",
  );
  process.exitCode = 1;
} else {
  try {
    assert.equal(data.user.id, outsider.id);
    console.log(
      "LIMITATION Supabase Auth issued a direct session during the gateway lock.",
    );
    const token = data.session.access_token;
    const read = await request("read", {}, token);
    assert.equal(read.status, 403);
    const result = await db.rpc("ll_read");
    assert.equal(result.error?.code, "P0001");
    assert(!result.data);
    const write = await db.rpc("ll_action", { op: "offline", d: {} });
    assert.equal(write.error?.code, "P0001");
    const authorize = await db.rpc("ll_authorize_session", { proof: null });
    assert.equal(authorize.error?.code, "42501");
    const alerts = await db.from("ll_notifications").select("id").limit(1);
    assert.ifError(alerts.error);
    assert.deepEqual(alerts.data, []);
    console.log(
      "PASS unapproved direct session denied by Vercel (403), database read/write, gateway grant and RLS",
    );
  } finally {
    const logout = await db.auth.signOut({ scope: "local" });
    assert.ifError(logout.error);
  }
}
