import { createHash, randomBytes } from "crypto";
import { prisma } from "./db";
import type { Actor } from "./authorize";
import { AppError } from "./errors";

const AGENT_PREFIX = "vk_agent_";

export function hashApiKey(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

export function generateApiKey(): { prefix: string; secret: string; full: string } {
  const prefix = randomBytes(4).toString("hex");
  const secretPart = randomBytes(24).toString("hex");
  const full = `${AGENT_PREFIX}${prefix}_${secretPart}`;
  return { prefix, secret: secretPart, full };
}

export async function actorFromAgentAuth(
  header: string | null,
): Promise<Extract<Actor, { type: "AGENT" }>> {
  if (!header?.startsWith("Bearer ")) throw new AppError("UNAUTHENTICATED", "Missing agent key", 401);
  const token = header.slice("Bearer ".length);
  if (!token.startsWith(AGENT_PREFIX)) throw new AppError("UNAUTHENTICATED", "Invalid agent key", 401);
  const rest = token.slice(AGENT_PREFIX.length);
  const [prefix] = rest.split("_");
  if (!prefix) throw new AppError("UNAUTHENTICATED", "Invalid agent key", 401);
  const key = await prisma.apiKey.findUnique({ where: { prefix } });
  if (!key || key.revokedAt) throw new AppError("UNAUTHENTICATED", "Invalid agent key", 401);
  if (key.expiresAt && key.expiresAt < new Date()) throw new AppError("UNAUTHENTICATED", "Key expired", 401);
  const expected = hashApiKey(token);
  if (key.keyHash !== expected) throw new AppError("UNAUTHENTICATED", "Invalid agent key", 401);
  await prisma.apiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } });
  return { type: "AGENT", keyId: key.id, scopes: key.scopes, pageIds: key.pageIds };
}

export const AGENT_FORBIDDEN_PATHS = [
  "/approve",
  "/publish-confirmation",
  "/revoke-approval",
  "/reject",
  "/mark-posted",
  "/api-keys",
  "/team",
  "/connections",
];