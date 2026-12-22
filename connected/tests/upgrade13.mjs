import { createRequire } from "node:module";
const { PGlite } = createRequire(process.env.PGLITE_ROOT + "/package.json")(
  "@electric-sql/pglite",
);
import { readFileSync } from "node:fs";
const db = new PGlite();
try {
  await db.exec(`
    create role anon; create role authenticated; create role service_role; create role supabase_auth_admin;
    create schema auth;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,banned_until timestamptz,raw_app_meta_data jsonb default '{}',raw_user_meta_data jsonb default '{}');
    create table auth.sessions(id uuid primary key,user_id uuid not null references auth.users,created_at timestamptz);
    create table auth.identities(user_id uuid references auth.users,provider text,provider_id text,identity_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$
     select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid $$;
    create publication supabase_realtime;
    create schema cron;
    create function cron.schedule(text,text,text) returns bigint language sql as $$select 1::bigint$$;
 `);

  const sql = (file) => readFileSync("connected/" + file + ".sql", "utf8");
  const test = async (label, body) => {
    await db.exec("begin;\n" + body + "\nrollback;");
    console.log("PASS", label);
  };
  const bundle = readFileSync(process.argv[2], "utf8");
  await db.exec("begin;\n" + bundle + "\ncommit;");
  await db.exec(sql("tests/operations12"));
  console.log("PASS legacy dispatch, settlement, laboratory and privacy");
  for (const name of [
    "v12/oauth",
    "v12/oauth-workspace",
    "v12/auth-limits",
    "v12/provider-upi-gate",
    "v12/management-identities",
    "v13/email",
    "v13/services",
  ]) {
    await db.exec("begin;\n" + sql(name) + "\ncommit;");
    console.log("PASS migration", name);
  }
  await test("IST rollover, 28 days per starting partner, pilot lock and RLS", sql("tests/finance13"));
  await test("password and recovery limits", sql("tests/auth-limits"));
  await test(
    "Google and partner separation",
    sql("tests/management-identities"),
  );
  const email = sql("tests/management-identities")
    .replace(/ insert into auth.identities[\s\S]*?;\n/, "")
    .replaceAll(
      "ll120_management_context(proof,true)",
      "ll120_management_context(proof,false)",
    )
    .replace(
      "if public.ll120_management_context(proof,false)->>'status'<>'approved'",
      `
   perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_user,'session_id',owner_login,'exp',exp,'aal','aal1',
      'amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',fresh)))::text,true);
   if public.ll120_management_context(proof,false)->>'status'<>'approved'`,
    )
    .replaceAll(
      "jsonb_build_array(jsonb_build_object('method','totp'",
      "jsonb_build_array(jsonb_build_object('method','otp','timestamp',fresh),jsonb_build_object('method','totp'",
    );
  await test(
    "invitation OTP, no Google identity, MFA, suspension and financial alias isolation",
    email,
  );
  await test("separate send and verify limits", sql("tests/email13"));
  for (const [service, kind] of [
    ["Day Carer", "Hourly"],
    ["Physiotherapy", "Consultation"],
    ["Driver Only", "Journey"],
    ["Driver with Taxi", "Round trip"],
    ["Blood Sample Collection", "Collection"],
  ]) {
    const fixture = sql("tests/operations13")
      .replaceAll("FIXTURE_SERVICE", service)
      .replaceAll("FIXTURE_KIND", kind);
    await db.exec(fixture);
    console.log(
      "PASS",
      service,
      "booking, release, safety, simulated payout and reconciliation",
    );
  }
} catch (e) {
  console.error(
    e.message,
    e.where ?? "",
    e.position ? e.query?.slice(+e.position - 85, +e.position + 85) : "",
  );
  process.exitCode = 1;
} finally {
  await db.close();
}
