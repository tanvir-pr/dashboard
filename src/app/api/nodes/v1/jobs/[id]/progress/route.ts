import { RenderJobStatus } from "@prisma/client";
import { actorFromNodeAuth } from "@/lib/node-auth";
import { handleRoute, json } from "@/lib/api-helpers";
import { prisma } from "@/lib/db";
import { assertNodeOwnsJob } from "@/lib/node-job-auth";
import { AppError } from "@/lib/errors";

const ALLOWED_PROGRESS: RenderJobStatus[] = [
  RenderJobStatus.CLAIMED,
  RenderJobStatus.RENDERING,
  RenderJobStatus.MIXING,
  RenderJobStatus.UPLOADING,
];

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    const actor = await actorFromNodeAuth(req.headers.get("authorization"));
    const { id } = await params;
    await assertNodeOwnsJob(id, actor.nodeId);
    const body = await req.json();
    if (body.logs?.length) {
      await prisma.renderLog.createMany({
        data: body.logs.map((l: { level: string; message: string }) => ({
          jobId: id,
          level: l.level,
          message: l.message,
        })),
      });
    }
    if (body.status) {
      if (!ALLOWED_PROGRESS.includes(body.status)) {
        throw new AppError("BAD_REQUEST", "Invalid job status", 400);
      }
      await prisma.renderJob.update({ where: { id }, data: { status: body.status } });
    }
    return json({ ok: true });
  });
}