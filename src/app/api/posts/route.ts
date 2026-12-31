import { handleRoute, json } from "@/lib/api-helpers";
import { requireActor } from "@/lib/api-auth";
import { prisma } from "@/lib/db";

export async function GET(req: Request) {
  return handleRoute(async () => {
    await requireActor();
    const url = new URL(req.url);
    const status = url.searchParams.get("status");
    const items = await prisma.platformPost.findMany({
      where: status ? { status: status as never } : undefined,
      include: { video: true, account: { include: { page: true } } },
      orderBy: { updatedAt: "desc" },
      take: 200,
    });
    return json({ items });
  });
}