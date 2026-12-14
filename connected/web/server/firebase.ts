import { applicationDefault, getApp, initializeApp } from "firebase-admin/app";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";

const appName = "longliv-staging";
export type FirebaseIdentity = { project: string; uid: string };
type Verify = (token: string, checkRevoked: boolean) => Promise<DecodedIdToken>;

/** Return an identity key only. LongLiv resolves roles from its own linked account. */
export async function verifyFirebaseIdentity(
  project: string,
  token: string,
  verify: Verify,
): Promise<FirebaseIdentity> {
  if (
    !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project) ||
    !token ||
    token.length > 8192
  ) {
    throw new Error("Firebase identity unavailable");
  }
  const claims = await verify(token, true);
  const now = Math.floor(Date.now() / 1000);
  if (
    claims.iss !== `https://securetoken.google.com/${project}` ||
    claims.aud !== project ||
    claims.sub !== claims.uid ||
    typeof claims.uid !== "string" ||
    !claims.uid ||
    claims.uid.length > 128 ||
    !Number.isFinite(claims.exp) ||
    claims.exp <= now ||
    claims.email_verified !== true ||
    !["google.com", "password"].includes(claims.firebase?.sign_in_provider)
  ) {
    throw new Error("Firebase identity unavailable");
  }
  return { project, uid: claims.uid };
}

export async function readFirebaseIdentity(
  token: string,
): Promise<FirebaseIdentity> {
  const project = process.env.LONGLIV_FIREBASE_PROJECT_ID;
  if (!project || process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error("Firebase verification unavailable");
  }
  // Configure Application Default Credentials in the server environment.
  // checkRevoked requires access to the verified project's Auth user records.
  let app;
  try {
    app = getApp(appName);
  } catch {
    app = initializeApp(
      { projectId: project, credential: applicationDefault() },
      appName,
    );
  }
  return verifyFirebaseIdentity(project, token, (idToken, checkRevoked) =>
    getAuth(app).verifyIdToken(idToken, checkRevoked),
  );
}
