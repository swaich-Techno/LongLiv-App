import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const users = JSON.parse(readFileSync(process.env.PRIVATE_DIR + "/users.json"));
const base = process.env.WEB_ORIGIN || "http://localhost:3000";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
const button = (page, name) => page.getByRole("button", { name, exact: true });
const sign = async (role) => {
  const page = await browser.newPage({
    viewport: { width: role === "client" ? 390 : 1280, height: 920 },
  });
  page.setDefaultTimeout(45000);
  await page.goto(base + (role === "admin" ? "/management" : ""));
  await page.locator("input[type=email]").fill(users[role].email);
  await page.locator("input[type=password]").fill(users[role].password);
  await button(page, "Sign in").click();
  await button(page, "Bookings").waitFor();
  return page;
};
const snap = (page, name) =>
  page.screenshot({
    path: process.env.SHOTS + "/" + name + ".png",
    fullPage: true,
  });
let provider;
try {
  const client = await sign("client");
  provider = await sign("provider");
  const admin = await sign("admin");
  await button(provider, "Start shift without GPS").click();
  await button(provider, "End shift").waitFor();
  await client
    .getByText(/Verified · Available/)
    .first()
    .waitFor();
  await admin
    .getByText(/1 available/)
    .first()
    .waitFor();
  await snap(client, "available");
  console.log(
    "PASS independent client and admin pages detected the provider shift without manual refresh",
  );
  await button(client, "LIVA").click();
  await client.locator("select").selectOption("Provider Matcher");
  await button(client, "Ask LIVA").click();
  await client.getByText(/Find verified, available professionals/).waitFor();
  await snap(client, "liva");
  await button(admin, "ATLAS").click();
  await admin.locator("select").selectOption("Report Generator");
  await button(admin, "Ask ATLAS").click();
  await admin.getByText(/Gross ₹200.00/).waitFor();
  await snap(admin, "atlas");
  console.log("PASS live provider matching and ATLAS gross report");
  await button(provider, "End shift").click();
  await button(provider, "Start shift without GPS").waitFor();
  await button(client, "Overview").click();
  await client
    .getByText(/Verified · Offline/)
    .first()
    .waitFor();
  console.log("PASS provider offline propagated to the authorised client");
} finally {
  if (provider && (await button(provider, "End shift").isVisible()))
    await button(provider, "End shift").click();
  await browser.close();
}
