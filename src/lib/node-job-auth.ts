import { prisma } from "./db";
import { AppError } from "./errors";
import { RenderJobStatus } from "@prisma/client";

export async function assertNodeOwnsJob(jobId: string, nodeId: string) {
  const job = await prisma.renderJob.findUnique({ where: { id: jobId } });
  if (!job) throw new AppError("NOT_FOUND", "Job not found", 404);
  if (!job.nodeId || job.nodeId !== nodeId) {
    throw new AppError("FORBIDDEN", "Job not assigned to this node", 403);
  }
  if (job.status === RenderJobStatus.SUCCEEDED || job.status === RenderJobStatus.CANCELLED) {
    throw new AppError("FORBIDDEN", "Job already finished", 403);
  }
  return job;
}