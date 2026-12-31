import { handleRoute, json } from "@/lib/api-helpers";
import { requireAction } from "@/lib/api-auth";
import { Action } from "@/lib/authorize";
import { validateSceneSpec } from "@/lib/spec-validation";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";

export async function POST(req: Request) {
  return handleRoute(async () => {
    await requireAction(Action.WRITE_SPECS);
    const body = await req.json();
    const video = await prisma.video.findUnique({
      where: { code: body.videoCode },
      include: { page: true, specs: { orderBy: { version: "desc" }, take: 1 } },
    });
    if (!video) throw new AppError("NOT_FOUND", "Video not found", 404);
    const nextVersion = body.version ?? (video.specs[0]?.version ?? 0) + 1;
    const result = await validateSceneSpec(body.content, {
      videoId: video.code,
      pageSlug: video.page.slug,
      nextVersion,
    });
    return json(result);
  });
}