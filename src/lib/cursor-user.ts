import { Role, UserStatus, type User } from "@prisma/client";
import { headers } from "next/headers";
import { roleForNewCursorUser } from "./bootstrap-owner";
import { prisma } from "./db";
import { isHostedHostname } from "./hosted";

type PersonIdentity = {
  kind: "person";
  email: string;
  name?: string;
  sub: string;
};

export function isCursorHosted(): boolean {
  return Boolean(process.env.CURSOR_APP_ID);
}

export async function isCursorHostedRuntime(): Promise<boolean> {
  if (process.env.CURSOR_APP_ID) return true;
  try {
    const h = await headers();
    return isHostedHostname(h.get("host") ?? "");
  } catch {
    return false;
  }
}

/** Map Grok Bot signed-in viewer to a dashboard User. */
export async function ensureUserFromCursorIdentity(
  identity: PersonIdentity,
  options?: { hosted?: boolean },
): Promise<User | null> {
  const email = identity.email?.trim().toLowerCase();
  if (!email) return null;

  const hosted = options?.hosted ?? Boolean(process.env.CURSOR_APP_ID);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.status === UserStatus.DISABLED) return null;
    return prisma.user.update({
      where: { id: existing.id },
      data: {
        name: existing.name || identity.name || email,
        status: UserStatus.ACTIVE,
        lastAuthAt: new Date(),
        lastLoginAt: new Date(),
      },
    });
  }

  const ownerCount = await prisma.user.count({ where: { role: Role.OWNER } });
  const roleChoice = roleForNewCursorUser(email, ownerCount, hosted);
  if (roleChoice === "deny") return null;

  return prisma.user.create({
    data: {
      email,
      name: identity.name || email,
      role: roleChoice,
      status: UserStatus.ACTIVE,
      lastAuthAt: new Date(),
      lastLoginAt: new Date(),
    },
  });
}