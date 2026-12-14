import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const users = JSON.parse(readFileSync(process.env.PRIVATE_DIR + "/users.json"));
const pass = (m) => console.log("PASS", m);
const call = async (db, op, d = {}) => {
  const { data, error } =
    op === "read"
      ? await db.rpc("ll_read")
      : await db.rpc("ll_action", { op, d });
  if (error) throw Error(op + ": " + error.message);
  return data;
};
const clients = {};
const sessions = [];
const origin = process.env.WEB_ORIGIN;
if (
  origin &&
  (origin !== "https://longliv-connected-v1.vercel.app" ||
    process.env.SUPABASE_URL !== "https://pwlusueiytnuvzmkfimt.supabase.co" ||
    Object.values(users).some((u) => !u.email.endsWith("@longliv.test")))
)
  throw Error("Use only the approved synthetic staging accounts");
for (const [role, user] of Object.entries(users)) {
  const credentials = { email: user.email, password: user.password };
  const management = ["admin", "super"].includes(role);
  let token;
  if (origin) {
    const res = await fetch(origin + "/api", {
      method: "POST",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        op: "login",
        management,
        native: true,
        d: credentials,
      }),
    });
    if (!res.ok) throw Error("Gateway login " + role + " HTTP " + res.status);
    token = (await res.json()).token;
    assert(token);
    sessions.push({ token, management });
  }
  const db = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_ANON_KEY,
    {
      auth: { persistSession: false, autoRefreshToken: false },
      ...(token
        ? { global: { headers: { Authorization: "Bearer " + token } } }
        : {}),
    },
  );
  if (!origin) {
    const { error } = await db.auth.signInWithPassword(credentials);
    if (error) throw error;
  }
  const data = await call(db, "read");
  assert.equal(data.me.role, role === "outsider" ? "client" : role);
  assert.equal(data.me.id, user.id);
  if (origin && (data.bookings.length || data.lab.length))
    throw Error("Existing scenario data. Refusing to duplicate transactions.");
  clients[role] = db;
  pass("Authenticated " + role);
}
const { client: c, provider: p, admin: a, super: h, outsider: o } = clients;
const deny = async (db, op, d) => {
  await assert.rejects(call(db, op, d));
  pass("Denied " + op);
};
const provider = users.provider.id;
const setup = await call(p, "read");
const service = setup.services.find((s) => s.title === "Day Care Helper");
await call(c, "profile", { value: "Demo Client", phone: "0000000000" });
await call(p, "profile", { value: "Demo Helper", phone: "0000000000" });
await call(p, "offline");
await call(p, "offer", {
  id: service.id,
  amount: 100000,
  years: 5,
  radius: 12,
  daily: true,
});
const checks = Array(6).fill(true);
await deny(c, "verify", { id: provider, checks });
if (!setup.providers[0]?.agreed) {
  await deny(a, "verify", { id: provider, checks });
  await deny(p, "agree", { value: "wrong" });
  await call(p, "agree", { value: setup.agreements[0].hash });
}
await call(a, "verify", { id: provider, checks });
pass("Agreement and provider verification");
const starts = new Date(
  Date.now() + 48 * 3600000 + Math.random() * 20 * 86400000,
).toISOString();
await call(p, "hours", {
  starts,
  ends: new Date(Date.parse(starts) + 7200000).toISOString(),
});
await call(p, "shift", { value: "consent" });
const shift = (await call(p, "read")).providers[0].shift;
await deny(c, "location", { id: shift });
const visible = await call(c, "read");
assert(!JSON.stringify(visible).includes('"0000000000"'));
assert(visible.providers.some((row) => row.id === provider));
await deny(c, "disclose", { id: provider, value: "Emergency safety" });
assert.equal(
  (await call(a, "disclose", { id: provider, value: "Support escalation" }))
    .phone,
  "0000000000",
);
assert((await call(h, "read")).audit.some((l) => l.op === "disclose"));
pass("Private contacts withheld and exceptional release audited");
const order = { id: provider, amount: 100000, starts, confirm: "yes" };
await deny(c, "book", { ...order, amount: 1 });
const { id } = await call(c, "book", order);
const find = async (db) =>
  (await call(db, "read")).bookings.find((b) => b.id === id);
await deny(c, "book", order);
assert.equal((await find(p)).status, "Requested");
assert.equal((await find(a)).status, "Requested");
assert.equal(await find(o), undefined);
await deny(o, "message", { id, value: "test" });
await deny(o, "pay", { id });
await deny(c, "accept", { id });
await call(p, "message", { id, value: "See you soon" });
assert((await call(c, "read")).messages.some((t) => t.booking === id));
await deny(c, "message", { id, value: "0000000000" });
await call(p, "accept", { id });
assert.equal((await find(c)).status, "Accepted");
await call(c, "pay", { id });
await deny(c, "pay", { id });
assert.equal((await find(p)).total, 120000);
await call(p, "start", { id });
await call(p, "finish", { id });
assert.equal((await find(a)).status, "Review");
await call(c, "confirm", { id });
pass(
  "One booking across accounts through Confirmed, ₹1,200 simulated collection",
);
const request = { id, kind: "Payout", value: "Demo settlement", amount: 1 };
const f = await call(h, "request", request);
await deny(a, "request", request);
await deny(h, "approve", f);
await deny(p, "approve", f);
await call(a, "approve", f);
await deny(a, "approve", f);
assert.equal((await find(c)).status, "Released");
for (const db of [a, h]) {
  const { ledger, payouts } = await call(db, "read");
  const line = ledger.find((t) => t.booking === id);
  assert.deepEqual(
    [line.gross, line.harkirat, line.gurpreet],
    [20000, 10000, 10000],
  );
  assert.equal(payouts.find((t) => t.booking === id).amount, 100000);
}
pass(
  "Self and duplicate approval blocked, ₹1,000 paid, shared ₹200 split ₹100 each",
);
await deny(a, "lab", { value: "Blood", amount: 10000 });
await call(h, "lab", { value: "Blood", amount: 10000 });
assert.equal((await call(a, "read")).lab.length, 0);
assert((await call(h, "read")).lab.some((l) => l.amount === 2000));
pass("Restricted laboratory commission");
await call(p, "offline");
await deny(p, "location", { id: shift, lat: 0, lon: 0, accuracy: 1 });
assert.equal((await call(p, "read")).providers[0].tracking, false);
const alerts = await o
  .from("ll_notifications")
  .select("*")
  .eq("recipient", provider);
assert.ifError(alerts.error);
assert.deepEqual(alerts.data, []);
assert((await p.from("ll_notifications").select("*")).data.length);
pass("Off-shift writes rejected and cross-account Realtime table RLS enforced");
console.log("Booking", id);

await Promise.all(
  sessions.map(async ({ token, management }) => {
    const result = await fetch(origin + "/api", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify({ op: "logout", management, native: true }),
    });
    assert.equal(result.status, 200);
  }),
);
