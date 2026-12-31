import { generateCadenceSlots } from "@/lib/cadence";
import { handleRoute, json } from "@/lib/api-helpers";
import { requireAction } from "@/lib/api-auth";
import { Action } from "@/lib/authorize";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    await requireAction(Action.MANAGE_PAGES);
    const { id } = await params;
    const body = await req.json();
    const page = await prisma.page.findUnique({ where: { id } });
    if (!page) throw new AppError("NOT_FOUND", "Page not found", 404);
    const weeks = Number(body.weeks ?? 8);
    const dates = generateCadenceSlots(page, weeks);
    const created = [];
    for (const plannedAt of dates) {
      const slot = await prisma.calendarSlot.create({
        data: { pageId: page.id, plannedAt, generatedBy: "cadence" },
      });
      created.push(slot);
    }
    return json({ created: created.length, slots: created });
  });
}