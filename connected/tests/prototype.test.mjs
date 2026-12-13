import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { skills, allowed } from "../web/app/skills.ts";
import { verifyPaymentSignature, reconcile } from "../web/payments.ts";
const file = (p) => new URL("../" + p, import.meta.url);
test("PDFs match migration and native agreement text matches reviewed source", () => {
  for (const name of ["EN", "PA"]) {
    const digest = createHash("sha256")
      .update(readFileSync(file("web/public/" + name + ".pdf")))
      .digest("hex");
    assert(readFileSync(file("db/001_core.sql"), "utf8").includes(digest));
    assert.deepEqual(
      readFileSync(file("agreements/" + name + ".md")),
      readFileSync(file("android/app/src/assist/assets/" + name + ".md")),
    );
  }
});
test("35 unique scoped skill documents", () => {
  assert.equal(new Set(skills.map((s) => s[0])).size, 35);
  for (const [name, scope] of skills) {
    const admin = ["management", "super"].includes(scope);
    assert(
      existsSync(
        file(
          "skills/" +
            (admin ? "ATLAS" : "LIVA") +
            "/" +
            name.replaceAll(" ", "-") +
            "/SKILL.md",
        ),
      ),
    );
    assert.equal(allowed(admin ? "client" : "super", scope), false);
  }
});
test("Verify exact webhook bytes, reject tampering and stale Cashfree timestamps", () => {
  const key = randomBytes(24).toString("hex"),
    raw = Buffer.from('{"id":"simulation"}'),
    time = String(Date.now());
  for (const provider of ["Razorpay", "Cashfree"]) {
    const signed = createHmac("sha256", key)
      .update(provider === "Razorpay" ? "" : time)
      .update(raw)
      .digest(provider === "Razorpay" ? "hex" : "base64");
    assert(verifyPaymentSignature(provider, raw, signed, key, time));
    assert(
      !verifyPaymentSignature(
        provider,
        Buffer.from("changed"),
        signed,
        key,
        time,
      ),
    );
    if (provider === "Cashfree")
      assert(
        !verifyPaymentSignature(
          provider,
          raw,
          signed,
          key,
          time,
          Number(time) + 310000,
        ),
      );
  }
});
test("Reconcile exact paise and refuse mixed currencies", () => {
  assert.equal(
    reconcile(
      { paise: 120000n, currency: "INR" },
      { paise: 119999n, currency: "INR" },
    ),
    -1n,
  );
  assert.throws(() =>
    reconcile({ paise: 1n, currency: "INR" }, { paise: 1n, currency: "USD" }),
  );
});
