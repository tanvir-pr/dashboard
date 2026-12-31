import { Role } from "@prisma/client";

export function configuredBootstrapOwnerEmail(): string | null {
  const email =
    process.env.BOOTSTRAP_OWNER_EMAIL?.trim().toLowerCase() ||
    process.env.OWNER_EMAIL?.trim().toLowerCase();
  return email || null;
}

/** Role for a new user when no row exists yet. Never grant Owner without an explicit allowlist on hosted apps. */
export function roleForNewCursorUser(email: string, ownerCount: number, hosted: boolean): Role | "deny" {
  if (ownerCount > 0) return Role.VIEWER;

  const bootstrapEmail = configuredBootstrapOwnerEmail();
  if (hosted) {
    if (!bootstrapEmail) return "deny";
    return email === bootstrapEmail ? Role.OWNER : Role.VIEWER;
  }

  if (bootstrapEmail) {
    return email === bootstrapEmail ? Role.OWNER : Role.VIEWER;
  }
  return Role.OWNER;
}