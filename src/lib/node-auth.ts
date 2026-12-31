import { prisma } from "./db";
import { AppError } from "./errors";
import { hashApiKey } from "./agent-auth";
import type { Actor } from "./authorize";

const NODE_PREFIX = "vk_node_";

export async function actorFromNodeAuth(
  header: string | null,
): Promise<Extract<Actor, { type: "NODE" }>> {
  if (!header?.startsWith("Bearer ")) throw new AppError("UNAUTHENTICATED", "Missing node token", 401);
  const token = header.slice("Bearer ".length);
  if (!token.startsWith(NODE_PREFIX)) throw new AppError("UNAUTHENTICATED", "Invalid node token", 401);
  const prefix = token.split("_")[2];
  const node = await prisma.renderNode.findFirst({ where: { tokenPrefix: prefix, disabledAt: null } });
  if (!node?.tokenHash || node.tokenHash !== hashApiKey(token)) {
    throw new AppError("UNAUTHENTICATED", "Invalid node token", 401);
  }
  return { type: "NODE", nodeId: node.id };
}