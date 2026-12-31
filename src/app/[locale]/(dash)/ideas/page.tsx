import { prisma } from "@/lib/db";
import { getTranslations } from "next-intl/server";

export default async function IdeasPage() {
  const t = await getTranslations("app");
  const ideas = await prisma.idea.findMany({ include: { page: true }, orderBy: { updatedAt: "desc" }, take: 100 });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t("nav.ideas")}</h1>
      {ideas.length === 0 ? (
        <p className="text-zinc-500">No ideas yet. Add one or let an agent submit ideas through the API.</p>
      ) : (
        <div className="grid gap-2">
          {ideas.map((idea) => (
            <div key={idea.id} className="rounded border border-zinc-800 p-3 text-sm">
              <p className="font-medium">
                {idea.title} <span className="text-zinc-500">[{idea.status}]</span>
              </p>
              <p className="text-zinc-400">{idea.summary}</p>
              {idea.page && <p className="text-xs text-zinc-500">{idea.page.name}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}