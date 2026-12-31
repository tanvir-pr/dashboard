import { getSessionActor } from "@/lib/session-actor";
import { handleRoute, json } from "@/lib/api-helpers";
import { confirmPublish } from "@/server/services/publish-service";
import { AppError } from "@/lib/errors";

export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  return handleRoute(async () => {
    const { code } = await params;
    const actor = await getSessionActor();
    if (!actor) throw new AppError("UNAUTHENTICATED", "Login required", 401);
    const body = await req.json();
    const result = await confirmPublish({
      actor,
      videoCode: code,
      expectedSha256: body.expectedSha256,
      confirmed: Boolean(body.confirmed),
      platforms: body.platforms ?? [],
    });
    return json(
      {
        confirmation: {
          id: result.confirmation.id,
          approvalId: result.confirmation.approvalId,
          fileSha256: result.confirmation.fileSha256,
        },
        posts: result.posts,
      },
      201,
    );
  });
}