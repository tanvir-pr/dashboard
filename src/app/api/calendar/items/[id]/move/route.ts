import { handleRoute, json } from "@/lib/api-helpers";
import { requireAction } from "@/lib/api-auth";
import { Action } from "@/lib/authorize";
import { moveCalendarItem } from "@/server/services/calendar-service";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    const { id } = await params;
    const actor = await requireAction(Action.MANAGE_IDEAS);
    const body = await req.json();
    const item = await moveCalendarItem({
      actor,
      itemId: id,
      plannedAt: body.plannedAt,
      shiftFollowingDays: body.shiftFollowingDays,
    });
    return json({ item });
  });
}