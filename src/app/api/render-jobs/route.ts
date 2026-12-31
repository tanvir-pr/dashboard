import { handleRoute, json } from "@/lib/api-helpers";
import { requireAction } from "@/lib/api-auth";
import { Action } from "@/lib/authorize";
import { prisma } from "@/lib/db";
import { queueRenderJob } from "@/server/services/render-service";

export async function GET() {
  return handleRoute(async () => {
    await requireAction(Action.VIEW);
    const items = await prisma.renderJob.findMany({
      include: { video: true, spec: true, node: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return json({ items });
  });
}

export async function POST(req: Request) {
  return handleRoute(async () => {
    const actor = await requireAction(Action.REQUEST_RENDER);
    const body = await req.json();
    const job = await queueRenderJob({
      actor,
      videoCode: body.videoCode,
      specId: body.specId,
      priority: body.priority,
    });
    return json({ job }, 201);
  });
}