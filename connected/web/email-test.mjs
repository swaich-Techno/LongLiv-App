// Private Cloud only. Mailpit is an isolated inbox with no outbound delivery.
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
const url = process.env.SUPABASE_URL;
assert.equal(url, "http://127.0.0.1:9400");
const db = createClient(url, process.env.SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const email = "test-" + randomBytes(8).toString("hex") + "@longliv.test";
const password = randomBytes(24).toString("hex");
async function verify() {
  const inbox = "http://127.0.0.1:8025/api/v1/";
  const list = await fetch(inbox + "messages").then((r) => r.json());
  const msg = list.messages.find((m) => m.To[0].Address === email);
  assert(msg, "Message missing");
  const doc = await fetch(inbox + "message/" + msg.ID).then((r) => r.json());
  const link = doc.HTML.match(/href="([^"]+)"/)?.[1].replaceAll("&amp;", "&");
  assert(link?.startsWith("http://127.0.0.1:9401/verify"));
  const response = await fetch(link, { redirect: "manual" });
  const params = new URLSearchParams(
    new URL(response.headers.get("location")).hash.slice(1),
  );
  assert(params.has("access_token"), "Confirmation did not issue a session");
  return params.get("access_token");
}
const { error, data } = await db.auth.signUp({
  email,
  password,
  options: { data: { workspace: "super" } },
});
if (error) throw error;
assert(!data.session);
assert((await db.auth.signInWithPassword({ email, password })).error);
await verify();
assert.ifError((await db.auth.signInWithPassword({ email, password })).error);
assert.equal((await db.rpc("ll_read")).data.me.role, "client");
assert.equal((await db.rpc("ll_claim_invitation")).data, false);
console.log(
  "PASS unverified login denied, email confirmation, fake Super registration stayed client, no uninvited claim",
);
assert.ifError((await db.auth.resetPasswordForEmail(email)).error);
const jwt = await verify();
const changed = randomBytes(24).toString("hex");
const response = await fetch("http://localhost:3000/api", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: "Bearer " + jwt,
  },
  body: JSON.stringify({ op: "password", d: { password: changed } }),
});
assert(response.ok, "Reset failed");
assert((await db.auth.signInWithPassword({ email, password })).error);
assert.ifError(
  (await db.auth.signInWithPassword({ email, password: changed })).error,
);
console.log("PASS password recovery via local inbox, previous password denied");
