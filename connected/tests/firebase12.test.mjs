import assert from "node:assert/strict";
import { test } from "node:test";
import { verifyFirebaseIdentity } from "../web/server/firebase.ts";

const project = "longliv-test";
const claims = {
  aud: project,
  iss: "https://securetoken.google.com/" + project,
  exp: (Date.now() / 1000) + 600,
  uid: "fixture-user",
  sub: "fixture-user",
  email_verified: true,
  firebase: { sign_in_provider: "google.com" },
  admin: true,
};

test("trusted SDK verification requests revocation checks and returns only the mapping key", async () => {
  assert.deepEqual(
    await verifyFirebaseIdentity(project, "synthetic-token", async (token, checkRevoked) => {
      assert.equal(token, "synthetic-token");
      assert.equal(checkRevoked, true);
      return claims;
    }),
    { project, uid: "fixture-user" },
  );
});
test("reject wrong issuer, wrong audience, expiry, unverified email and non-user credentials", async () => {
  for (const alteration of [
    { aud: "unrelated-project" },
    { iss: "https://securetoken.google.com/unrelated-project" },
    { exp: 0 },
    { sub: "another-user" },
    { email_verified: false },
    { firebase: { sign_in_provider: "custom" } },
  ]) {
    await assert.rejects(verifyFirebaseIdentity(project, "synthetic-token", async () =>
      ({ ...claims, ...alteration })), /identity unavailable/);
  }
  await assert.rejects(verifyFirebaseIdentity(project, "revoked-fixture", async () => {
    throw new Error("SDK rejected revoked token");
  }), /revoked token/);
});
