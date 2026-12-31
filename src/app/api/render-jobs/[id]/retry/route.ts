import { handleRoute, json } from "@/lib/api-helpers";
import { requireAction } from "@/lib/api-auth";
import { Action } from "@/lib/authorize";
import { retryRenderJob } from "@/server/services/render-service";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    const actor = await requireAction(Action.REQUEST_RENDER);
    const { id } = await params;
    const job = await retryRenderJob(id, actor);
    return json({ job });
  });
}