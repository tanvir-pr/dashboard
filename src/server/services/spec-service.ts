import { ActorType, SpecSource, VideoStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { validateSceneSpec } from "@/lib/spec-validation";
import { sha256CanonicalJson } from "@/lib/hash";
import { invalidateApprovalForVideo } from "./video-invalidation";
import type { Actor } from "@/lib/authorize";
import { writeAudit } from "@/lib/audit";

export async function createSpecVersion(params: {
  actor: Actor;
  videoCode: string;
  content: Record<string, unknown>;
  source?: SpecSource;
}) {
  const video = await prisma.video.findUnique({
    where: { code: params.videoCode },
    include: { page: true, specs: { orderBy: { version: "desc" }, take: 1 } },
  });
  if (!video) throw new AppError("NOT_FOUND", "Video not found", 404);

  const nextVersion = (video.specs[0]?.version ?? 0) + 1;
  const validation = await validateSceneSpec(params.content, {
    videoId: video.code,
    pageSlug: video.page.slug,
    nextVersion,
  });

  const specSha256 = sha256CanonicalJson(params.content);
  const actorType =
    params.actor.type === "AGENT"
      ? ActorType.AGENT
      : params.actor.type === "USER"
        ? ActorType.USER
        : ActorType.SYSTEM;
  const actorId =
    params.actor.type === "USER" ? params.actor.user.id : params.actor.type === "AGENT" ? params.actor.keyId : undefined;

  const spec = await prisma.sceneSpec.create({
    data: {
      videoId: video.id,
      version: nextVersion,
      content: params.content as object,
      specSha256,
      isValid: validation.isValid,
      validationErrors: validation.errors as object,
      validationWarnings: validation.warnings as object,
      source: params.source ?? SpecSource.DASHBOARD,
      authorType: actorType,
      authorId: actorId,
    },
  });

  let approvalInvalidated = false;
  if (validation.isValid) {
    const nextStatus =
      video.status === VideoStatus.SCRIPT || video.status === VideoStatus.IDEA
        ? VideoStatus.SPEC_READY
        : video.status;
    await prisma.video.update({
      where: { id: video.id },
      data: {
        currentSpecId: spec.id,
        status: nextStatus,
      },
    });
    const invalidatingStatuses = [
      VideoStatus.APPROVED,
      VideoStatus.PACKAGED,
      VideoStatus.PUBLISH_CONFIRMED,
      VideoStatus.SCHEDULED,
    ] as const;
    if (invalidatingStatuses.includes(video.status as (typeof invalidatingStatuses)[number])) {
      await invalidateApprovalForVideo(video.id, "new_spec_version");
      approvalInvalidated = true;
    }
  }

  await writeAudit({
    actorType,
    actorId,
    action: "spec.create",
    entityType: "scene_spec",
    entityId: spec.id,
    pageId: video.pageId,
    summary: `Spec v${nextVersion} for ${video.code}`,
  });

  return { spec, video: { code: video.code, status: VideoStatus.SPEC_READY }, approvalInvalidated };
}