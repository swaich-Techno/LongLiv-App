// One valid sign-in for the dedicated synthetic client. No failed password attempts.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const { client2 } = JSON.parse(readFileSync(process.env.PRIVATE_DIR + "/users.json"));
assert(/^ll11-client2-[0-9a-f]{12}@longliv\.test$/.test(client2.email));
const headers = { "Content-Type": "application/json", apikey: process.env.SUPABASE_ANON_KEY };
const base = "https://pwlusueiytnuvzmkfimt.supabase.co";
const post = (url, body, headers) =>
  fetch(url, { headers, redirect: "error", method: "POST", body: JSON.stringify(body) });
const grant = await post(base + "/auth/v1/token?grant_type=password", client2, headers);
assert.equal(grant.status, 200);
const { access_token } = await grant.json();
assert(access_token);
const authorization = "Bearer " + access_token;
console.log("LIMITATION Supabase Auth independently issued a valid synthetic session");
try {
  const read = await post(base + "/rest/v1/rpc/ll11_read", {}, { ...headers, authorization });
  assert.equal((await read.json()).message, "Verify your email, session and access");
  const app = await post("https://longliv-assist-v11.vercel.app/api", { op: "read", native: true }, {
    "Content-Type": "application/json", authorization,
  });
  assert.equal(app.status, 403);
  console.log("PASS both the database and v1.1 API denied the unapproved session");
} finally {
  assert((await post(base + "/auth/v1/logout?scope=local", {}, { ...headers, authorization })).ok);
}
