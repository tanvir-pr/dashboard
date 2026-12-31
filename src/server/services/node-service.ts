import { RenderJobStatus } from "@prisma/client";
import { prisma } from "@/lib/db";

export async function claimNextJob(nodeId: string) {
  const job = await prisma.renderJob.findFirst({
    where: { status: RenderJobStatus.QUEUED },
    orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
    include: { video: true, spec: true },
  });
  if (!job) return null;
  const claimed = await prisma.renderJob.findUnique({
    where: { id: job.id },
    include: { video: true, spec: true },
  });
  const updated = await prisma.renderJob.updateMany({
    where: { id: job.id, status: RenderJobStatus.QUEUED },
    data: {
      status: RenderJobStatus.CLAIMED,
      nodeId,
      claimedAt: new Date(),
      attempts: job.attempts + 1,
      startedAt: new Date(),
    },
  });
  if (updated.count === 0) return null;
  return claimed;
}