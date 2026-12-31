import { prisma } from "@/lib/db";
import { getTranslations } from "next-intl/server";

export default async function IdeasPage() {
  const t = await getTranslations("app");
  const ideas = await prisma.idea.findMany({ include: { page: true }, orderBy: { updatedAt: "desc" }, take: 100 });
  const columns = ["NEW", "SHORTLISTED", "ASSIGNED", "IN_PRODUCTION", "REJECTED"] as const;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t("nav.ideas")}</h1>
      <div className="grid gap-3 overflow-x-auto md:grid-cols-5">
        {columns.map((col) => (
          <div key={col} className="min-w-[200px] rounded border border-zinc-800 p-2">
            <p className="mb-2 text-xs font-medium text-zinc-500">{col}</p>
            {ideas
              .filter((i) => i.status === col)
              .map((idea) => (
                <div key={idea.id} className="mb-2 rounded bg-zinc-900 p-2 text-xs">
                  <p className="font-medium">{idea.title}</p>
                  <p className="text-zinc-500">{idea.summary}</p>
                </div>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}