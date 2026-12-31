import { handleRoute, json } from "@/lib/api-helpers";
import { requireAction } from "@/lib/api-auth";
import { Action } from "@/lib/authorize";
import { prisma } from "@/lib/db";

export async function GET(req: Request) {
  return handleRoute(async () => {
    await requireAction(Action.AUDIT);
    const url = new URL(req.url);
    const limit = Math.min(Number(url.searchParams.get("limit") ?? 100), 200);
    const items = await prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    return json({ items });
  });
}