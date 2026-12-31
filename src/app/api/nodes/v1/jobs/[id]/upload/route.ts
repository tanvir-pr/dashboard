import { actorFromNodeAuth } from "@/lib/node-auth";
import { handleRoute, json } from "@/lib/api-helpers";
import { prisma } from "@/lib/db";
import { assertNodeOwnsJob } from "@/lib/node-job-auth";
import { putObject } from "@/lib/storage";
import { AppError } from "@/lib/errors";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    const actor = await actorFromNodeAuth(req.headers.get("authorization"));
    const { id } = await params;
    await assertNodeOwnsJob(id, actor.nodeId);
    const job = await prisma.renderJob.findUnique({
      where: { id },
      include: { video: true, spec: true },
    });
    if (!job) throw new AppError("NOT_FOUND", "Job not found", 404);

    const prefix = `renders/${job.video.code}/v${job.spec.version}/${job.id}`;
    const form = await req.formData();
    const video = form.get("video");
    const cover = form.get("cover");
    if (!video || !(video instanceof Blob)) {
      throw new AppError("BAD_REQUEST", "video file required", 400);
    }
    const videoKey = `${prefix}/final.mp4`;
    await putObject(videoKey, Buffer.from(await video.arrayBuffer()));

    let coverKey: string | undefined;
    if (cover && cover instanceof Blob) {
      coverKey = `${prefix}/cover.png`;
      await putObject(coverKey, Buffer.from(await cover.arrayBuffer()));
    }

    return json({
      files: {
        videoKey,
        coverKey: coverKey ?? `${prefix}/cover.png`,
        logKey: `${prefix}/render.log`,
      },
    });
  });
}