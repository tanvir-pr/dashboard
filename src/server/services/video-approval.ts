import {
  ActorType,
  ReviewDecision,
  VideoStatus,
  type Render,
} from "@prisma/client";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { authorize, Action, requireRecentAuth, type Actor } from "@/lib/authorize";
import { recomputeRenderHash, getValidApproval } from "@/lib/approval";
import { writeAudit } from "@/lib/audit";
import { invalidateApprovalForVideo } from "./video-invalidation";

export async function approveVideo(params: {
  actor: Actor;
  videoCode: string;
  renderId: string;
  expectedSha256: string;
  watchedConfirmed: boolean;
  note?: string;
  ip?: string;
}) {
  if (params.actor.type !== "USER") {
    throw new AppError("AGENT_FORBIDDEN", "Agents cannot approve or publish.", 403);
  }
  if (!authorize(params.actor, Action.APPROVE)) {
    throw new AppError("NOT_ALLOWED_TO_APPROVE", "Not allowed to approve", 403);
  }
  const user = params.actor.user;
  if (!requireRecentAuth(user)) {
    throw new AppError("REAUTH_REQUIRED", "Re-authentication required", 403);
  }
  if (!params.watchedConfirmed) {
    throw new AppError("INVALID_STATE", "Confirmation required", 400);
  }

  const video = await prisma.video.findUnique({
    where: { code: params.videoCode },
    include: { approvals: true, page: true },
  });
  if (!video) throw new AppError("NOT_FOUND", "Video not found", 404);
  if (video.status !== VideoStatus.IN_REVIEW) {
    throw new AppError("INVALID_STATE", "Video not in review", 409);
  }

  const render = await prisma.render.findUnique({ where: { id: params.renderId } });
  if (!render || render.videoId !== video.id) throw new AppError("NOT_FOUND", "Render not found", 404);

  const fileHash = await recomputeRenderHash(render);
  if (fileHash !== params.expectedSha256 || fileHash !== render.sha256) {
    throw new AppError("HASH_MISMATCH", "File hash does not match", 409);
  }

  const blocking = await prisma.comment.count({
    where: { videoId: video.id, blocking: true, resolvedAt: null },
  });
  if (blocking > 0) throw new AppError("BLOCKING_COMMENTS_OPEN", "Resolve blocking comments first", 422);

  const approval = await prisma.$transaction(async (tx) => {
    const row = await tx.approval.create({
      data: {
        videoId: video.id,
        renderId: render.id,
        decision: ReviewDecision.APPROVED,
        fileSha256: fileHash,
        specSha256: (await tx.sceneSpec.findUnique({ where: { id: render.specId } }))?.specSha256 ?? "",
        decidedById: user.id,
        note: params.note,
      },
    });
    await tx.video.update({
      where: { id: video.id },
      data: {
        status: VideoStatus.APPROVED,
        candidateRenderId: render.id,
        currentApprovalId: row.id,
      },
    });
    await tx.statusChange.create({
      data: {
        videoId: video.id,
        fromStatus: video.status,
        toStatus: VideoStatus.APPROVED,
        actorType: ActorType.USER,
        actorId: user.id,
      },
    });
    return row;
  });

  await writeAudit({
    actorType: ActorType.USER,
    actorId: user.id,
    action: "approval.create",
    entityType: "video",
    entityId: video.id,
    pageId: video.pageId,
    summary: `Approved ${video.code}`,
    after: { approvalId: approval.id, fileSha256: fileHash },
    ip: params.ip,
  });

  return { approval, video: { code: video.code, status: VideoStatus.APPROVED } };
}

export async function assertCanMarkPosted(actor: Actor, videoId: string, render: Render) {
  if (actor.type === "AGENT") throw new AppError("AGENT_FORBIDDEN", "Agents cannot approve or publish.", 403);
  if (!authorize(actor, Action.MARK_POSTED)) throw new AppError("FORBIDDEN", "Not allowed", 403);
  const video = await prisma.video.findUnique({ where: { id: videoId }, include: { approvals: true } });
  if (!video) throw new AppError("NOT_FOUND", "Video not found", 404);
  const validity = await getValidApproval(video, render, video.approvals);
  if (!validity.valid) {
    throw new AppError("APPROVAL_INVALID", `Cannot post: ${validity.reason}`, 409);
  }
  return { video, approval: validity.approval };
}

export async function systemCannotApprove(actor: Actor) {
  if (actor.type === "SYSTEM" || actor.type === "AGENT" || actor.type === "NODE") {
    throw new AppError("NOT_ALLOWED_TO_APPROVE", "System cannot approve", 403);
  }
}

export { invalidateApprovalForVideo };