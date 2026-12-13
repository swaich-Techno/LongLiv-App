// Run only against a fresh isolated staging project. Writes private credentials outside Git.
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
const {
  SUPABASE_URL: url,
  SUPABASE_SERVICE_ROLE_KEY: key,
  PRIVATE_DIR: dir,
} = process.env;
if (!dir || process.env.ISOLATED_DEMO !== url)
  throw Error("Confirm dedicated demo URL");
const db = createClient(url, key, { auth: { persistSession: false } });
const users = {};
for (const role of ["client", "provider", "admin", "super", "outsider"]) {
  const email =
    "demo-" + role + "-" + randomBytes(5).toString("hex") + "@longliv.test";
  const password = randomBytes(24).toString("base64url");
  const { data, error } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { workspace: role },
  });
  if (error) throw error;
  users[role] = { email, password, id: data.user.id };
  writeFileSync(dir + "/users.json", JSON.stringify(users, null, 2), {
    mode: 0o600,
  });
}
writeFileSync(
  dir + "/partners.sql",
  `begin;
update ll.user_roles set role='admin',partner='Gurpreet Singh Benipal' where id='${users.admin.id}' and role='client';
update ll.user_roles set role='super',partner='Harkirat Singh' where id='${users.super.id}' and role='client';
commit;`,
  { mode: 0o600 },
);
