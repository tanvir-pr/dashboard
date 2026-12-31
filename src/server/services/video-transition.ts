import { ActorType, VideoStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import type { Actor } from "@/lib/authorize";
import { invalidateApprovalForVideo } from "./video-invalidation";
import { writeAudit } from "@/lib/audit";

const AGENT_ALLOWED: Partial<Record<VideoStatus, VideoStatus[]>> = {
  [VideoStatus.IDEA]: [VideoStatus.SCRIPT],
  [VideoStatus.SCRIPT]: [VideoStatus.SPEC_READY],
  [VideoStatus.RENDERED]: [VideoStatus.IN_REVIEW],
  [VideoStatus.CHANGES_REQUESTED]: [VideoStatus.SCRIPT, VideoStatus.SPEC_READY],
};

export async function transitionVideo(params: {
  actor: Actor;
  videoCode: string;
  to: VideoStatus;
  reason?: string;
}) {
  const video = await prisma.video.findUnique({ where: { code: params.videoCode }, include: { page: true } });
  if (!video) throw new AppError("NOT_FOUND", "Video not found", 404);

  if (params.actor.type === "AGENT") {
    const allowed = AGENT_ALLOWED[video.status] ?? [];
    if (!allowed.includes(params.to)) {
      throw new AppError("AGENT_FORBIDDEN_TRANSITION", "Transition not allowed for agent", 403);
    }
  }

  if (params.to === VideoStatus.IN_REVIEW && video.status !== VideoStatus.RENDERED) {
    throw new AppError("INVALID_STATE", "Must be rendered to enter review", 409);
  }

  const from = video.status;
  const actorType =
    params.actor.type === "USER" ? ActorType.USER : params.actor.type === "AGENT" ? ActorType.AGENT : ActorType.SYSTEM;
  const actorId =
    params.actor.type === "USER"
      ? params.actor.user.id
      : params.actor.type === "AGENT"
        ? params.actor.keyId
        : undefined;

  await prisma.$transaction(async (tx) => {
    await tx.video.update({ where: { id: video.id }, data: { status: params.to } });
    await tx.statusChange.create({
      data: {
        videoId: video.id,
        fromStatus: from,
        toStatus: params.to,
        actorType,
        actorId,
        reason: params.reason,
      },
    });
  });

  await writeAudit({
    actorType,
    actorId,
    action: "video.transition",
    entityType: "video",
    entityId: video.id,
    pageId: video.pageId,
    summary: `${video.code}: ${from} → ${params.to}`,
  });

  return { code: video.code, status: params.to };
}