import { handleRoute, json } from "@/lib/api-helpers";
import { requireActor } from "@/lib/api-auth";
import { getCalendarItems } from "@/server/services/calendar-service";

export async function GET(req: Request) {
  return handleRoute(async () => {
    await requireActor();
    const url = new URL(req.url);
    const from = new Date(url.searchParams.get("from") ?? Date.now() - 86400000 * 14);
    const to = new Date(url.searchParams.get("to") ?? Date.now() + 86400000 * 60);
    const pageIds = url.searchParams.get("pageIds")?.split(",").filter(Boolean);
    return json({ items: await getCalendarItems(from, to, pageIds) });
  });
}