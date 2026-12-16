import { seal, unseal } from "../flow";

const lifetimeMs = 180_000;
const purpose = "ll120-android-oauth-return";
const codePattern = /^[A-Za-z0-9_-]{10,250}$/;
const ticketPattern = /^[A-Za-z0-9_-]{40,1024}$/;

export const androidPanels = {
  assist: {
    name: "LongLiv Assist",
    packageName: "in.longliv.v1.assist.stage12",
    management: false,
  },
  management: {
    name: "LL Management",
    packageName: "in.longliv.v1.management.stage12",
    management: true,
  },
} as const;

export type AndroidPanel = keyof typeof androidPanels;

type Handoff = { code: string; panel: AndroidPanel; expires: number };

export function androidHandoff(panel: AndroidPanel, code: string) {
  if (!codePattern.test(code)) return null;
  return seal({ code, panel, expires: Date.now() + lifetimeMs }, purpose);
}

export function codeFromAndroidHandoff(panel: AndroidPanel, ticket: string) {
  if (!ticketPattern.test(ticket)) return null;
  const handoff = unseal<Handoff>(ticket, purpose);
  return handoff?.panel === panel && codePattern.test(handoff.code)
    ? handoff.code
    : null;
}

export const handoffMaxAge = lifetimeMs / 1000;
