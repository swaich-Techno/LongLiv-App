import assert from "node:assert/strict";
import { chromium } from "playwright";

const origin = process.env.TEST_ORIGIN || "http://127.0.0.1:3012";
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
const browser = await chromium.launch({ executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] });
try {
  const page = await browser.newPage({viewport: {width: 390, height: 900}});
  const operations = [];
  await page.route("**/api", async (route) => {
    operations.push(route.request().postDataJSON().op);
    await route.fulfill({status: 401, json: {error: "Sign in to continue"}});
  });
  await page.goto(origin);
  await page.getByRole("heading", {name: "Care. Comfort. Convenience."}).waitFor();
  assert.equal(await page.locator('input[type="password"]').count(), 0);
  assert.equal(await page.getByRole("button", {name:"Request service", exact:true}).count(), 4);
  assert(!(await page.locator("main").innerText()).includes("LL Management"));
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  await page.getByRole("link", {name: "Find a service"}).click();
  await page.getByRole("article").filter({has: page.getByRole("heading", {name: "Physiotherapy", exact: true})})
    .getByRole("button", {name: "Request service"}).click();
  await page.getByText("Selected service · Physiotherapy").waitFor();
  await page.getByRole("button", {name: "Back to services"}).click();
  await page.getByRole("button", {name: "Work with LongLiv"}).click();
  await page.getByRole("heading", {name: "Create account"}).waitFor();
  await page.getByRole("button", {name: "Back to services"}).click();
  await page.getByRole("button", {name: "ਪੰਜਾਬੀ", exact:true}).click();
  await page.getByRole("heading", {name: "ਦੇਖਭਾਲ। ਆਰਾਮ। ਸਹੂਲਤ।"}).waitFor();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (process.env.PILOT_SCREENSHOT) {
    await page.goto(origin);
    await page.getByRole("heading", {name: "Care. Comfort. Convenience."}).waitFor();
    await page.screenshot({path: process.env.PILOT_SCREENSHOT, fullPage: true});
  }

  await page.goto(origin + "/management");
  await page.getByLabel("Authenticator code").waitFor();
  assert(!operations.some((op) => op !== "read"));
  console.log("PASS anonymous service navigation, preserved selection, provider registration entry, Punjabi, mobile width and protected management entry");
} finally {
  await browser.close();
}
