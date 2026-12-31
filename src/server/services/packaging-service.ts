import { ActorType, PackagingStatus, type Platform } from "@prisma/client";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { checkPackagingLimits } from "@/lib/packaging-limits";
import type { Actor } from "@/lib/authorize";
import { writeAudit } from "@/lib/audit";

export async function upsertPackageDraft(params: {
  actor: Actor;
  videoCode: string;
  platform: Platform;
  body: {
    title?: string;
    caption?: string;
    hashtags?: string[];
    tags?: string[];
    firstComment?: string;
    status?: PackagingStatus;
  };
}) {
  const video = await prisma.video.findUnique({ where: { code: params.videoCode } });
  if (!video) throw new AppError("NOT_FOUND", "Video not found", 404);

  const issues = checkPackagingLimits(params.platform as "YOUTUBE_SHORTS" | "TIKTOK" | "INSTAGRAM_REELS" | "FACEBOOK_REELS", {
    title: params.body.title,
    caption: params.body.caption,
    hashtags: params.body.hashtags,
    tags: params.body.tags,
  });
  if (issues.length) throw new AppError("PACKAGING_INVALID", issues.join("; "), 422);

  const actorType =
    params.actor.type === "USER" ? ActorType.USER : params.actor.type === "AGENT" ? ActorType.AGENT : ActorType.SYSTEM;
  const actorId =
    params.actor.type === "USER" ? params.actor.user.id : params.actor.type === "AGENT" ? params.actor.keyId : undefined;

  let status = params.body.status ?? PackagingStatus.DRAFT;
  if (params.actor.type === "AGENT") status = PackagingStatus.DRAFT;

  const pkg = await prisma.$transaction(async (tx) => {
    const updated = await tx.package.upsert({
      where: { videoId_platform: { videoId: video.id, platform: params.platform } },
      create: {
        videoId: video.id,
        platform: params.platform,
        status,
        title: params.body.title,
        caption: params.body.caption,
        hashtags: params.body.hashtags ?? [],
        tags: params.body.tags ?? [],
        firstComment: params.body.firstComment,
        updatedByType: actorType,
        updatedById: actorId,
      },
      update: {
        status,
        title: params.body.title,
        caption: params.body.caption,
        hashtags: params.body.hashtags ?? [],
        tags: params.body.tags ?? [],
        firstComment: params.body.firstComment,
        updatedByType: actorType,
        updatedById: actorId,
        version: { increment: 1 },
      },
    });

    const activeConfirmation = await tx.publishConfirmation.findFirst({
      where: { videoId: video.id, cancelledAt: null },
      orderBy: { confirmedAt: "desc" },
    });
    if (activeConfirmation) {
      await tx.publishConfirmation.update({
        where: { id: activeConfirmation.id },
        data: {
          cancelledAt: new Date(),
          cancelReason: "packaging_changed",
          cancelledById: actorId,
        },
      });
    }

    return updated;
  });

  await writeAudit({
    actorType,
    actorId,
    action: "package.updated",
    entityType: "package",
    entityId: pkg.id,
    pageId: video.pageId,
    summary: `Package ${params.platform} for ${params.videoCode}`,
  });

  return pkg;
}