import { skills } from "./app/skills.ts";
import { mkdirSync, writeFileSync } from "node:fs";
for (const [name, scope, purpose, tool] of skills) {
  const dir =
    "../skills/" +
    (["management", "super"].includes(scope) ? "ATLAS" : "LIVA") +
    "/" +
    name.replaceAll(" ", "-");
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    dir + "/SKILL.md",
    `# ${name}

${purpose}.

Allowed scope is **${scope}**. Public scope includes authenticated clients and providers. Management includes Admin and Super Admin.

Input is JSON \`{"op":"assistant","d":{"value":"${name}"}}\`. Output is JSON \`{"reply":"string"}\`.

The read-only \`${tool}\` selector uses ll_read() under the caller's JWT. Never return private contacts, raw messages, identifiers of unrelated customers or medical advice. Never change a booking, tracking, access or payment. No approval is required to read. Booking commitments require a separate explicit confirmation.

Tests
- Compare the reply to the authorised ${tool} result for a synthetic account.
- Reject unauthenticated, out-of-scope and disabled requests. Verify no writes occur.
`,
  );
}
