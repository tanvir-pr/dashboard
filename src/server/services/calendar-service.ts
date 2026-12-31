import { randomUUID } from "crypto";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { writeAudit } from "@/lib/audit";
import { ActorType } from "@prisma/client";
import type { Actor } from "@/lib/authorize";

export async function getCalendarItems(from: Date, to: Date, pageIds?: string[]) {
  const where = {
    plannedAt: { gte: from, lte: to },
    ...(pageIds?.length ? { pageId: { in: pageIds } } : {}),
  };
  const slots = await prisma.calendarSlot.findMany({
    where,
    include: {
      page: true,
      video: { include: { page: true } },
    },
    orderBy: { plannedAt: "asc" },
  });
  return slots.map((s) => ({
    id: s.id,
    kind: s.videoId ? "video" : "slot",
    plannedAt: s.plannedAt,
    pageId: s.pageId,
    pageName: s.page.name,
    pageSlug: s.page.slug,
    videoId: s.videoId,
    videoCode: s.video?.code,
    videoTitle: s.video?.title,
    videoStatus: s.video?.status,
    note: s.note,
    generatedBy: s.generatedBy,
  }));
}

export async function moveCalendarItem(params: {
  actor: Actor;
  itemId: string;
  plannedAt: string;
  shiftFollowingDays?: number;
}) {
  const slot = await prisma.calendarSlot.findUnique({ where: { id: params.itemId } });
  if (!slot) throw new AppError("NOT_FOUND", "Calendar item not found", 404);
  const newDate = new Date(params.plannedAt);
  const deltaMs = newDate.getTime() - slot.plannedAt.getTime();

  await prisma.$transaction(async (tx) => {
    await tx.calendarSlot.update({ where: { id: slot.id }, data: { plannedAt: newDate } });
    if (slot.videoId) {
      await tx.video.update({
        where: { id: slot.videoId },
        data: { plannedPublishAt: newDate },
      });
    }
    if (params.shiftFollowingDays && params.shiftFollowingDays !== 0) {
      const following = await tx.calendarSlot.findMany({
        where: { pageId: slot.pageId, plannedAt: { gt: slot.plannedAt } },
      });
      for (const f of following) {
        const moved = new Date(f.plannedAt.getTime() + deltaMs);
        await tx.calendarSlot.update({ where: { id: f.id }, data: { plannedAt: moved } });
        if (f.videoId) {
          await tx.video.update({ where: { id: f.videoId }, data: { plannedPublishAt: moved } });
        }
      }
    }
  });

  await writeAudit({
    actorType: params.actor.type === "USER" ? ActorType.USER : ActorType.SYSTEM,
    actorId: params.actor.type === "USER" ? params.actor.user.id : undefined,
    action: "calendar.move",
    entityType: "calendar_slot",
    entityId: slot.id,
    pageId: slot.pageId,
    summary: `Rescheduled to ${newDate.toISOString()}`,
    before: { plannedAt: slot.plannedAt },
    after: { plannedAt: newDate },
  });

  return { id: slot.id, plannedAt: newDate };
}

export async function proposeCalendarMove(params: {
  agentKeyId: string;
  slotId: string;
  proposedAt: string;
  note?: string;
}) {
  const proposals = await getProposals();
  proposals.push({
    id: randomUUID(),
    slotId: params.slotId,
    proposedAt: params.proposedAt,
    agentKeyId: params.agentKeyId,
    note: params.note,
    status: "PENDING",
    createdAt: new Date().toISOString(),
  });
  await prisma.setting.upsert({
    where: { key: "calendar_proposals" },
    create: { key: "calendar_proposals", value: proposals as object },
    update: { value: proposals as object },
  });
  return proposals[proposals.length - 1];
}

export async function getProposals() {
  const row = await prisma.setting.findUnique({ where: { key: "calendar_proposals" } });
  return (row?.value as unknown[]) ?? [];
}