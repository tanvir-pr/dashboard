import {
  ActorType,
  NodeKind,
  QcStatus,
  RenderJobStatus,
  VideoStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { getObjectBuffer, putObject, resolveStorageKey } from "@/lib/storage";
import { sha256Hex } from "@/lib/hash";
import type { Actor } from "@/lib/authorize";
import { writeAudit } from "@/lib/audit";

export async function queueRenderJob(params: {
  actor: Actor;
  videoCode: string;
  specId?: string;
  priority?: number;
}) {
  const video = await prisma.video.findUnique({
    where: { code: params.videoCode },
    include: { specs: { orderBy: { version: "desc" }, take: 1 } },
  });
  if (!video) throw new AppError("NOT_FOUND", "Video not found", 404);
  const spec = params.specId
    ? await prisma.sceneSpec.findUnique({ where: { id: params.specId } })
    : video.specs[0];
  if (!spec || spec.videoId !== video.id) throw new AppError("NOT_FOUND", "Spec not found", 404);
  if (!spec.isValid) throw new AppError("SPEC_INVALID", "Spec must be valid", 422);

  const requestedByType =
    params.actor.type === "AGENT" ? ActorType.AGENT : params.actor.type === "USER" ? ActorType.USER : ActorType.SYSTEM;
  const requestedById =
    params.actor.type === "USER" ? params.actor.user.id : params.actor.type === "AGENT" ? params.actor.keyId : undefined;

  const job = await prisma.renderJob.create({
    data: {
      videoId: video.id,
      specId: spec.id,
      priority: params.priority ?? 0,
      status: RenderJobStatus.QUEUED,
      requestedByType,
      requestedById,
    },
  });

  await prisma.video.update({ where: { id: video.id }, data: { status: VideoStatus.RENDER_QUEUED } });

  return job;
}

export async function retryRenderJob(jobId: string, actor: Actor) {
  const job = await prisma.renderJob.findUnique({ where: { id: jobId } });
  if (!job) throw new AppError("NOT_FOUND", "Job not found", 404);
  const video = await prisma.video.findUnique({ where: { id: job.videoId } });
  return queueRenderJob({ actor, videoCode: video!.code, specId: job.specId, priority: job.priority + 1 });
}

const NODE_COMPLETABLE: RenderJobStatus[] = [
  RenderJobStatus.CLAIMED,
  RenderJobStatus.RENDERING,
  RenderJobStatus.MIXING,
  RenderJobStatus.UPLOADING,
];

export async function completeRenderJob(params: {
  jobId: string;
  nodeId: string;
  storageKey: string;
  coverKey?: string;
  reportedSha256: string;
  qc: Record<string, unknown>;
  fileName?: string;
  /** Internal dashboard manual upload only */
  trustedInternal?: boolean;
}) {
  const job = await prisma.renderJob.findUnique({
    where: { id: params.jobId },
    include: { video: true, spec: true },
  });
  if (!job) throw new AppError("NOT_FOUND", "Job not found", 404);

  if (!params.trustedInternal) {
    if (!job.nodeId || job.nodeId !== params.nodeId) {
      throw new AppError("FORBIDDEN", "Job not assigned to this node", 403);
    }
    if (!NODE_COMPLETABLE.includes(job.status)) {
      throw new AppError("FORBIDDEN", "Job is not in a completable state", 403);
    }
  }

  let storageKey: string;
  let coverKey: string | undefined;
  try {
    storageKey = resolveStorageKey(params.storageKey);
    if (params.coverKey) coverKey = resolveStorageKey(params.coverKey);
  } catch {
    throw new AppError("BAD_REQUEST", "Invalid storage key", 400);
  }

  const buf = await getObjectBuffer(storageKey);
  const fileHash = sha256Hex(buf);
  if (fileHash !== params.reportedSha256) {
    await prisma.renderJob.update({
      where: { id: job.id },
      data: { status: RenderJobStatus.FAILED, errorMessage: "HASH_MISMATCH_UPLOAD" },
    });
    throw new AppError("HASH_MISMATCH", "Upload hash mismatch", 409);
  }

  const render = await prisma.$transaction(async (tx) => {
    const r = await tx.render.create({
      data: {
        videoId: job.videoId,
        specId: job.specId,
        jobId: job.id,
        nodeId: params.nodeId,
        nodeKind: NodeKind.LAPTOP,
        storageKey,
        coverKey,
        fileName: params.fileName ?? "final.mp4",
        fileSizeBytes: BigInt(buf.length),
        sha256: fileHash,
        reportedSha256: params.reportedSha256,
        durationSec: Number(params.qc.durationSec ?? 0),
        width: Number(params.qc.width ?? 1080),
        height: Number(params.qc.height ?? 1920),
        fps: Number(params.qc.fps ?? 30),
        hasAudio: Boolean(params.qc.hasAudio),
        qcStatus: QcStatus.PASSED,
        qcReport: params.qc as object,
      },
    });
    await tx.renderJob.update({
      where: { id: job.id },
      data: { status: RenderJobStatus.SUCCEEDED, finishedAt: new Date() },
    });
    await tx.video.update({
      where: { id: job.videoId },
      data: {
        status: VideoStatus.IN_REVIEW,
        candidateRenderId: r.id,
      },
    });
    await tx.statusChange.create({
      data: {
        videoId: job.videoId,
        fromStatus: VideoStatus.RENDERING,
        toStatus: VideoStatus.IN_REVIEW,
        actorType: ActorType.SYSTEM,
        reason: "render_complete",
      },
    });
    return r;
  });

  return render;
}

export async function manualUploadRender(params: {
  actor: Actor;
  videoCode: string;
  buffer: Buffer;
  specId: string;
}) {
  const video = await prisma.video.findUnique({ where: { code: params.videoCode } });
  if (!video) throw new AppError("NOT_FOUND", "Video not found", 404);
  const key = `renders/${video.code}/manual/${Date.now()}/final.mp4`;
  await putObject(key, params.buffer);
  const hash = sha256Hex(params.buffer);
  const job = await prisma.renderJob.create({
    data: {
      videoId: video.id,
      specId: params.specId,
      status: RenderJobStatus.SUCCEEDED,
      requestedByType: ActorType.USER,
      requestedById: params.actor.type === "USER" ? params.actor.user.id : undefined,
      finishedAt: new Date(),
    },
  });
  return completeRenderJob({
    jobId: job.id,
    nodeId: "",
    storageKey: key,
    reportedSha256: hash,
    qc: { durationSec: 5, width: 1080, height: 1920, fps: 30, hasAudio: false },
    trustedInternal: true,
  });
}