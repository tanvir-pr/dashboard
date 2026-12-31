import { actorFromNodeAuth } from "@/lib/node-auth";
import { handleRoute, json } from "@/lib/api-helpers";
import { completeRenderJob } from "@/server/services/render-service";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    const actor = await actorFromNodeAuth(req.headers.get("authorization"));
    const { id } = await params;
    const body = await req.json();
    const render = await completeRenderJob({
      jobId: id,
      nodeId: actor.nodeId,
      storageKey: body.files.videoKey,
      coverKey: body.files.coverKey,
      reportedSha256: body.reportedSha256,
      qc: body.qc ?? {},
    });
    return json({ render });
  });
}