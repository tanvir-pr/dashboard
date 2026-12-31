import { headers } from "next/headers";
import type { NextRequest } from "next/server";
import { getIdentity } from "../../cursor/identity";
import { ensureUserFromCursorIdentity, isCursorHostedRuntime } from "./cursor-user";
import { isVerifiedPerson, productionIdentityDenialReason } from "./cursor-identity-guard";
import { isHostedHostname } from "./hosted";
import type { User } from "@prisma/client";

function hostFromRequest(req: NextRequest | Headers): string {
  if ("get" in req && typeof req.get === "function") {
    return req.get("host") ?? "";
  }
  return "";
}

export async function userFromCursorIdentityRequest(req: NextRequest | Headers): Promise<User | null> {
  const identity = await getIdentity(req);
  if (!isVerifiedPerson(identity)) return null;
  const host = hostFromRequest(req);
  if (productionIdentityDenialReason(host, identity)) return null;
  const hosted = isHostedHostname(host) || Boolean(process.env.CURSOR_APP_ID);
  return ensureUserFromCursorIdentity(
    {
      kind: "person",
      email: identity.email,
      name: identity.name,
      sub: identity.sub,
    },
    { hosted },
  );
}

export async function userFromCursorIdentityHeaders(): Promise<User | null> {
  if (!(await isCursorHostedRuntime())) return null;
  const h = await headers();
  return userFromCursorIdentityRequest(h);
}