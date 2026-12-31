import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import { CalendarBoard } from "@/components/calendar-board";
import { getCalendarItems } from "@/server/services/calendar-service";

export default async function PageCalendarPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = await prisma.page.findUnique({ where: { slug } });
  if (!page) notFound();
  const from = new Date(Date.now() - 14 * 86400000);
  const to = new Date(Date.now() + 60 * 86400000);
  const items = await getCalendarItems(from, to, [page.id]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{page.name} calendar</h1>
      <CalendarBoard
        items={items.map((i) => ({
          id: i.id,
          plannedAt: i.plannedAt.toISOString(),
          pageName: i.pageName,
          pageSlug: i.pageSlug,
          videoCode: i.videoCode,
          videoTitle: i.videoTitle,
          videoStatus: i.videoStatus,
        }))}
      />
    </div>
  );
}