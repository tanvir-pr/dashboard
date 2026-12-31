import type { Identity } from "../../cursor/identity";
import { isHostedHostname } from "./hosted";

type VerifiedPerson = Extract<Identity, { verified: true; kind: "person" }>;

export function isVerifiedPerson(identity: Identity): identity is VerifiedPerson {
  return identity.verified && identity.kind === "person";
}

/** Block preview tokens against the production app host (shared Postgres). */
export function productionIdentityDenialReason(host: string, identity: Identity): string | null {
  if (!isHostedHostname(host)) return null;
  if (!identity.verified) return null;
  if (identity.stage === "preview") return "preview_not_allowed";
  return null;
}