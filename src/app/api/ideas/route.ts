import { handleRoute, json } from "@/lib/api-helpers";
import { requireAction } from "@/lib/api-auth";
import { Action } from "@/lib/authorize";
import { prisma } from "@/lib/db";
import { findDuplicateWarning } from "@/lib/ideas-duplicate";
import { ActorType } from "@prisma/client";

export async function GET() {
  return handleRoute(async () => {
    await requireAction(Action.VIEW);
    return json({ items: await prisma.idea.findMany({ include: { page: true }, orderBy: { updatedAt: "desc" } }) });
  });
}

export async function POST(req: Request) {
  return handleRoute(async () => {
    const actor = await requireAction(Action.MANAGE_IDEAS);
    if (actor.type !== "USER") throw new Error("User required");
    const body = await req.json();
    const duplicateWarning = await findDuplicateWarning(body.title, body.summary ?? "");
    const idea = await prisma.idea.create({
      data: {
        title: body.title,
        titleBn: body.titleBn,
        summary: body.summary ?? "",
        pageId: body.pageId,
        status: body.status,
        source: body.source ?? actor.user.name ?? actor.user.email,
        createdByType: ActorType.USER,
        createdById: actor.user.id,
      },
    });
    return json({ idea, duplicateWarning }, 201);
  });
}