import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { getIdentity } from "../../cursor/identity";
import { ensureDatabase } from "./ensure-database";
import type { Actor } from "./authorize";
import { actorFromUserId } from "./authorize";
import { prisma } from "./db";
import { Role } from "@prisma/client";
import { ensureUserFromCursorIdentity } from "./cursor-user";
import { isVerifiedPerson, productionIdentityDenialReason } from "./cursor-identity-guard";
import { isHostedHostname } from "./hosted";

export type HostedGateResult =
  | { status: "skip" }
  | { status: "ok"; actor: Actor }
  | { status: "deny"; reason: string };

function prismaCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "code" in error) {
    return String((error as { code: unknown }).code);
  }
  return undefined;
}

function reasonFromError(error: unknown): string {
  const code = prismaCode(error);
  if (code === "P2021" || code === "P1014") return "database_schema_missing";
  if (code === "P1001" || code === "P1002") return "database_unreachable";
  return "server_error";
}

/** Hosted access: verify identity, provision user, never throw (deny with reason instead). */
export async function hostedAccessGate(): Promise<HostedGateResult> {
  const h = await headers();
  if (!isHostedHostname(h.get("host") ?? "")) {
    return { status: "skip" };
  }

  try {
    await ensureDatabase();
  } catch (error) {
    console.error("[hosted-auth] ensureDatabase failed:", error);
    return { status: "deny", reason: "database_setup_failed" };
  }

  try {
    const identity = await getIdentity(h);
    if (!isVerifiedPerson(identity)) {
      return { status: "deny", reason: identity.verified ? "invalid_identity" : identity.reason };
    }
    const previewDeny = productionIdentityDenialReason(h.get("host") ?? "", identity);
    if (previewDeny) {
      return { status: "deny", reason: previewDeny };
    }
    if (!identity.email?.trim()) {
      return { status: "deny", reason: "email_missing" };
    }

    const user = await ensureUserFromCursorIdentity(
      {
        kind: "person",
        email: identity.email,
        name: identity.name,
        sub: identity.sub,
      },
      { hosted: true },
    );
    if (!user) {
      const ownerCount = await prisma.user.count({ where: { role: Role.OWNER } });
      const reason =
        ownerCount === 0 && !process.env.BOOTSTRAP_OWNER_EMAIL?.trim() && !process.env.OWNER_EMAIL?.trim()
          ? "bootstrap_owner_email_not_set"
          : "user_provision_failed";
      return { status: "deny", reason };
    }

    const actor = await actorFromUserId(user.id);
    if (!actor) {
      return { status: "deny", reason: "user_provision_failed" };
    }
    return { status: "ok", actor };
  } catch (error) {
    console.error("[hosted-auth] identity or provision failed:", error);
    return { status: "deny", reason: reasonFromError(error) };
  }
}

export async function redirectHostedDeny(reason: string): Promise<never> {
  const locale = await getLocale();
  redirect(`/${locale}/access-required?reason=${encodeURIComponent(reason)}`);
}