import { authEvent, settings, withToken, type ManagementRole } from "./flow";

type ManagedContext =
  | { status: "approved"; role: ManagementRole; subject: string }
  | { status: "activation" | "pending" | "denied" };

export async function managedContext(
  token: string,
  googleCallback: boolean,
): Promise<ManagedContext | null> {
  const { data, error } = await withToken(token).rpc(
    "ll120_management_context",
    {
      proof: settings().proof,
      google_callback: googleCallback,
    },
  );
  if (error) {
    authEvent("management_context", error.code);
    throw new Error("Management access could not be verified");
  }
  return data;
}

export function managedMessage(
  status: Exclude<ManagedContext["status"], "approved">,
) {
  if (status === "pending")
    return "Your verified identity is awaiting Super Admin approval.";
  if (status === "activation")
    return "Use an emailed sign-in code or Google to activate this invitation in LL Management.";
  return "This account cannot access LL Management.";
}

export async function verifiedFactor(token: string) {
  const { data, error } = await withToken().auth.getUser(token);
  if (error || !data.user)
    throw new Error("Sign in again before managing your authenticator");
  return data.user.factors?.find(
    (factor) => factor.factor_type === "totp" && factor.status === "verified",
  )?.id;
}

async function factorRequest(token: string, path: string, data: object) {
  const { url, key } = settings();
  const response = await fetch(url + "/auth/v1/factors" + path, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      apikey: key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
    cache: "no-store",
  });
  const result = await response.json();
  if (!response.ok) {
    authEvent("management_factor", result.error_code || result.code);
    throw new Error(
      response.status === 429
        ? "Wait before trying another code."
        : "Check your authenticator code.",
    );
  }
  return result;
}

export async function enrollFactor(token: string) {
  const factor = await factorRequest(token, "", {
    factor_type: "totp",
    issuer: "LongLiv",
  });
  const image = factor.totp?.qr_code;
  if (
    typeof factor.id !== "string" ||
    typeof image !== "string" ||
    !image.trimStart().startsWith("<svg")
  )
    throw new Error("Authenticator setup is unavailable");
  return {
    id: factor.id,
    qrCode:
      "data:image/svg+xml;base64," + Buffer.from(image).toString("base64"),
  };
}

export async function verifyManagedFactor(
  token: string,
  factorId: string,
  otp: string,
) {
  if (!/^[0-9]{6}$/.test(otp))
    throw new Error("Enter a six-digit authenticator code.");
  const challenge = await factorRequest(
    token,
    "/" + encodeURIComponent(factorId) + "/challenge",
    {},
  );
  const result = await factorRequest(
    token,
    "/" + encodeURIComponent(factorId) + "/verify",
    {
      challenge_id: challenge.id,
      code: otp,
    },
  );
  if (typeof result.access_token !== "string")
    throw new Error("Management session could not be verified");
  const db = withToken(result.access_token);
  const grant = await db.rpc("ll120_grant_management", {
    proof: settings().proof,
  });
  if (grant.error || grant.data !== true) {
    authEvent("management_grant", grant.error?.code);
    throw new Error("Management session could not be verified");
  }
  const read = await db.rpc("ll120_read");
  if (read.error || !read.data)
    throw new Error("Management workspace unavailable");
  return { data: read.data, token: result.access_token };
}
