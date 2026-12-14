import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { skills, allowed } from "./app/skills.ts";
import assert from "node:assert/strict";
const users = JSON.parse(readFileSync(process.env.PRIVATE_DIR + "/users.json"));
const base = process.env.WEB_ORIGIN || "http://localhost:3000";
const request = async (op, d, management = false, token) =>
  fetch(base + "/api", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify({ op, d, management, native: true }),
  });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
let count = new Set();
try {
  for (const role of ["client", "provider", "admin", "super"]) {
    const management = ["admin", "super"].includes(role);
    const page = await browser.newPage({
      viewport: { width: role === "client" ? 390 : 1280, height: 900 },
    });
    page.setDefaultTimeout(30000);
    const res = await page.goto(base + (management ? "/management" : ""));
    assert(res.headers()["content-security-policy"]);
    const snap = async (name) => {
      await page.screenshot({
        path: process.env.SHOTS + "/" + name + ".png",
        fullPage: true,
      });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + " overflow",
      );
    };
    const button = (name) => page.getByRole("button", { name, exact: true });
    await button("Sign in").waitFor();
    if (role === "client") {
      await snap("mobile");
      await button("ਪੰਜਾਬੀ").click();
      await snap("punjabi");
      await button("English").click();
    }
    if (role === "admin") await snap("desktop");
    const { email, password } = users[role];
    await page.locator("input[type=email]").fill(email);
    await page.locator("input[type=password]").fill(password);
    await button("Sign in").click();
    await button("Bookings").waitFor();
    await snap(role);
    await button("Bookings").click();
    await page
      .getByText(/^Released ·/)
      .first()
      .waitFor();
    await snap(role + "-history");
    if (management) {
      await button("Finance").click();
      await snap(role + "-finance");
    }
    await button("Logout").click();
    await button("Sign in").waitFor();
    console.log("PASS UI sign-in, shared booking, layout, logout", role);
    await page.close();
    const login = await request("login", { email, password }, management);
    const data = await login.json();
    assert.equal(data.me?.role, role, data.error);
    for (const [value, scope] of skills) {
      if (!allowed(role, scope) || count.has(value)) continue;
      const response = await request(
        "assistant",
        { value },
        management,
        data.token,
      );
      const answer = await response.json();
      assert(
        answer.reply && !answer.reply.includes("undefined"),
        value + " " + JSON.stringify(answer),
      );
      count.add(value);
    }
    if (role === "client") {
      assert.equal((await request("read", {}, true, data.token)).status, 403);
      assert.equal(
        (
          await request(
            "assistant",
            { value: "Financial Analyst" },
            false,
            data.token,
          )
        ).ok,
        false,
      );
    }
    await request("logout", {}, management, data.token);
    assert(!(await request("read", {}, management, data.token)).ok);
  }
  assert.equal(count.size, 35);
  console.log("PASS 35 live assistant skills and management boundary");
  if (process.env.TEST_LIMIT === "yes" && base === "https://longliv-connected-v1.vercel.app") {
    await import("./lockout.mjs");
  } else if (process.env.TEST_LIMIT === "yes") {
    const { email, password } = users.outsider;
    for (let i = 0; i < 5; i++)
      assert.equal(
        (await request("login", { email, password: "synthetic-wrong" })).status,
        401,
      );
    const blocked = await request("login", { email, password });
    assert.equal(blocked.status, 429);
    console.log(
      "PASS sixth API attempt blocked for",
      blocked.headers.get("retry-after"),
      "seconds",
    );
    const db = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_ANON_KEY,
    );
    const direct = await db.auth.signInWithPassword({ email, password });
    console.log(
      direct.error
        ? "Direct result " + direct.error.message
        : "LIMITATION direct Auth accepted a correct password while gateway limited",
    );
  }
} finally {
  await browser.close();
}
