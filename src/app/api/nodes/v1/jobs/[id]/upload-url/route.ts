import { handleRoute, json } from "@/lib/api-helpers";
import { actorFromNodeAuth } from "@/lib/node-auth";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    const actor = await actorFromNodeAuth(req.headers.get("authorization"));
    const { id } = await params;
    const job = await prisma.renderJob.findUnique({
      where: { id },
      include: { video: true, spec: true },
    });
    if (!job) throw new AppError("NOT_FOUND", "Job not found", 404);
    if (job.nodeId && job.nodeId !== actor.nodeId) throw new AppError("FORBIDDEN", "Not your job", 403);

    const prefix = `renders/${job.video.code}/v${job.spec.version}/${job.id}`;
    return json({
      files: {
        videoKey: `${prefix}/final.mp4`,
        coverKey: `${prefix}/cover.png`,
        logKey: `${prefix}/render.log`,
      },
      note: "Upload bytes via node complete path after writing to storage keys (Phase 1 local storage).",
    });
  });
}