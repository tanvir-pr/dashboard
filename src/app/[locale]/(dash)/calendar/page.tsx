import { prisma } from "@/lib/db";
import { getTranslations } from "next-intl/server";
import { CalendarBoard } from "@/components/calendar-board";
import { getCalendarItems } from "@/server/services/calendar-service";

export default async function CalendarPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("app");
  const from = new Date(Date.now() - 14 * 86400000);
  const to = new Date(Date.now() + 60 * 86400000);
  const items = await getCalendarItems(from, to);
  const pages = await prisma.page.findMany({ where: { status: "ACTIVE" } });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">{t("nav.calendar")}</h1>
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
      <section>
        <h2 className="mb-2 text-lg font-medium">Per-page calendars</h2>
        <ul className="text-sm text-sky-400">
          {pages.map((p) => (
            <li key={p.id}>
              <a href={`/${locale}/pages/${p.slug}/calendar`}>{p.name}</a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}