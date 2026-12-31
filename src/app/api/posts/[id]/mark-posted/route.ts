import { getSessionActor } from "@/lib/session-actor";
import { handleRoute, json } from "@/lib/api-helpers";
import { markPostPosted } from "@/server/services/publish-service";
import { AppError } from "@/lib/errors";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    const { id } = await params;
    const actor = await getSessionActor();
    if (!actor) throw new AppError("UNAUTHENTICATED", "Login required", 401);
    const body = await req.json();
    await markPostPosted({
      actor,
      postId: id,
      url: body.url,
      publishedAt: body.publishedAt ?? new Date().toISOString(),
      note: body.note,
    });
    return json({ ok: true });
  });
}