import { headers } from "next/headers";
import type { NextRequest } from "next/server";
import { getIdentity } from "../../cursor/identity";
import { ensureUserFromCursorIdentity, isCursorHostedRuntime } from "./cursor-user";
import type { User } from "@prisma/client";

export async function userFromCursorIdentityRequest(req: NextRequest | Headers): Promise<User | null> {
  const identity = await getIdentity(req);
  if (!identity.verified || identity.kind !== "person") return null;
  return ensureUserFromCursorIdentity({
    kind: "person",
    email: identity.email,
    name: identity.name,
    sub: identity.sub,
  });
}

export async function userFromCursorIdentityHeaders(): Promise<User | null> {
  if (!(await isCursorHostedRuntime())) return null;
  const h = await headers();
  return userFromCursorIdentityRequest(h);
}