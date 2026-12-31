import { getSessionActor } from "@/lib/session-actor";
import { handleRoute, json } from "@/lib/api-helpers";
import { approveVideo } from "@/server/services/video-approval";
import { AppError } from "@/lib/errors";

export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  return handleRoute(async () => {
    const { code } = await params;
    const actor = await getSessionActor();
    if (!actor) throw new AppError("UNAUTHENTICATED", "Login required", 401);
    const body = await req.json();
    const result = await approveVideo({
      actor,
      videoCode: code,
      renderId: body.renderId,
      expectedSha256: body.expectedSha256,
      watchedConfirmed: Boolean(body.watchedConfirmed),
      note: body.note,
    });
    return json({
      approval: {
        id: result.approval.id,
        decision: result.approval.decision,
        fileSha256: result.approval.fileSha256,
        createdAt: result.approval.createdAt,
      },
      video: result.video,
    });
  });
}