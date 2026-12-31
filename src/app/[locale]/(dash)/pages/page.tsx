import { listPages } from "@/lib/page-factory";
import { getTranslations } from "next-intl/server";
import { GenerateSlotsForm } from "@/components/generate-slots-form";

export default async function PagesListPage() {
  const t = await getTranslations("app");
  const pages = await listPages();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t("nav.pages")}</h1>
      {pages.length === 0 ? (
        <p className="text-zinc-500">No pages yet. Create a page to start planning.</p>
      ) : (
        <>
        <table className="w-full text-left text-sm">
          <thead className="text-zinc-500">
            <tr>
              <th className="py-2">Name</th>
              <th>Slug</th>
              <th>Cadence</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {pages.map((p) => (
              <tr key={p.id} className="border-t border-zinc-800">
                <td className="py-2">{p.name}</td>
                <td>{p.slug}</td>
                <td>
                  {p.cadenceMode} {p.cadenceIntervalDays ? `(${p.cadenceIntervalDays}d)` : ""}
                </td>
                <td>{p.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <GenerateSlotsForm pages={pages.map((p) => ({ id: p.id, name: p.name }))} />
        </>
      )}
    </div>
  );
}