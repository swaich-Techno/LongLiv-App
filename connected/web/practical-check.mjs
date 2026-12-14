import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { skills, allowed } from "./app/skills.ts";
const url = "https://longliv-assist-v11.vercel.app";
const users = JSON.parse(readFileSync(process.env.PRIVATE_DIR + "/users.json"));
const mgr = (k) => ["admin", "super"].includes(k);
const post = async (k, op, d = {}, token) =>
  fetch(url + "/api", {
    method: "POST",
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify({ op, d, native: true, management: mgr(k) }),
  });
if (process.env.API_ONLY === "yes") {
  const seen = new Set();
  for (const k of Object.keys(users)) {
    const res = await post(k, "login", users[k]);
    assert.equal(res.status, 200, k);
    const data = await res.json();
    const role = mgr(k) ? k : k.startsWith("client") ? "client" : "provider";
    assert.equal(data.me.role, role);
    assert.equal(data.mode, "Simulation");
    assert(!data.upiReady);
    assert(
      !data.bookings.length &&
        !data.lab.length &&
        !data.ledger.length &&
        !data.payouts.length &&
        !data.journal.length,
    );
    if (role === "provider") assert(!data.providers[0].verified);
    if (!mgr(k)) {
      assert(!data.versions && !data.balances);
      if (k === "client1")
        assert.equal((await post(k, "configure", {}, data.token)).status, 400);
    } else {
      assert(
        !data.versions.length &&
          !data.settlements.length &&
          !data.collections.length,
      );
      assert(
        data.balances.every(
          (s) =>
            s.net === 0 &&
            s.simulated === 0 &&
            s.liabilities === 0 &&
            s.verified === 0 &&
            s.payouts === 0,
        ),
      );
    }
    console.log("PASS clean hosted scope", k);
    const tasks = skills.filter(
      ([name, scope]) => allowed(role, scope) && !seen.has(name),
    );
    for (let i = 0; i < tasks.length; i += 4)
      await Promise.all(
        tasks.slice(i, i + 4).map(async ([value]) => {
          const answer = await post(k, "assistant", { value }, data.token);
          assert.equal(answer.status, 200, value);
          const { reply } = await answer.json();
          assert(reply && !/undefined|NaN|@/.test(reply), value);
          seen.add(value);
        }),
      );
    // End only the synthetic Auth session. Avoid business events in the clean cohort.
    const logout = await fetch(
      "https://pwlusueiytnuvzmkfimt.supabase.co/auth/v1/logout?scope=local",
      {
        method: "POST",
        headers: {
          apikey: process.env.SUPABASE_ANON_KEY,
          Authorization: "Bearer " + data.token,
        },
      },
    );
    assert(logout.ok);
    assert(!(await post(k, "read", {}, data.token)).ok);
  }
  assert.equal(seen.size, 35);
  console.log("PASS all 35 skills, guest boundaries, logout");
} else {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
  });
  try {
    for (const k of ["client1", "care", "admin", "super"]) {
      const page = await browser.newPage({
        viewport: { width: k === "admin" ? 1280 : 390, height: 900 },
      });
      page.setDefaultTimeout(40000);
      const snap = async (n) => {
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({
          path: process.env.SHOTS + "/" + n + ".png",
          fullPage: true,
          animations: "disabled",
        });
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          n + " overflow",
        );
      };
      const button = (n) => page.getByRole("button", { name: n, exact: true });
      await page.goto(url + (mgr(k) ? "/management" : ""));
      await button("Sign in").waitFor();
      if (k === "client1" || k === "admin") await snap(k + "-login");
      if (k === "client1") {
        await button("ਪੰਜਾਬੀ").click();
        await snap("punjabi");
        await button("English").click();
      }
      await page.locator("input[type=email]").fill(users[k].email);
      await page.locator("input[type=password]").fill(users[k].password);
      await button("Sign in").click();
      await button("Bookings").waitFor();
      await snap(k);
      console.log("PASS hosted web", k);
      if (mgr(k)) {
        await button("UPI & closing").click();
        await page
          .getByText("UPI payment collection is not yet activated.")
          .waitFor();
        await snap(k + "-rotation");
        await button("Operations").click();
        await snap(k + "-team");
        await button("Finance").click();
        await snap(k + "-finance");
      } else if (k === "care") {
        await button("Profile").click();
        await snap("provider-profile");
      }
      await button(mgr(k) ? "ATLAS" : "LIVA").click();
      const skill = mgr(k) ? "Report Generator" : "Price Explainer";
      if (k !== "care") {
        await page.locator("select").selectOption(skill);
        await button(mgr(k) ? "Ask ATLAS" : "Ask LIVA").click();
        await page
          .getByText(/Simulation · No pending|Daily IST rotation/)
          .first()
          .waitFor();
        await snap(k + "-assistant");
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
