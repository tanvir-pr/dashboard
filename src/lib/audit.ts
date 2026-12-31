import type { ActorType } from "@prisma/client";
import { prisma } from "./db";

export async function writeAudit(params: {
  actorType: ActorType;
  actorId?: string;
  actorLabel?: string;
  action: string;
  entityType: string;
  entityId?: string;
  pageId?: string;
  summary: string;
  before?: unknown;
  after?: unknown;
  ip?: string;
  userAgent?: string;
  requestId?: string;
}) {
  await prisma.auditLog.create({ data: params as never });
}