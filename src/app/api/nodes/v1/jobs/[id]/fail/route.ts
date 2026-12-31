import { RenderJobStatus } from "@prisma/client";
import { actorFromNodeAuth } from "@/lib/node-auth";
import { handleRoute, json } from "@/lib/api-helpers";
import { prisma } from "@/lib/db";
import { assertNodeOwnsJob } from "@/lib/node-job-auth";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    const actor = await actorFromNodeAuth(req.headers.get("authorization"));
    const { id } = await params;
    await assertNodeOwnsJob(id, actor.nodeId);
    const body = await req.json();
    const job = await prisma.renderJob.update({
      where: { id },
      data: { status: RenderJobStatus.FAILED, errorMessage: body.error ?? "failed", finishedAt: new Date() },
    });
    return json({ job });
  });
}