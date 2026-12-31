import { getTranslations } from "next-intl/server";

export default async function AnalyticsPage() {
  const t = await getTranslations("app");
  return (
    <div>
      <h1 className="text-2xl font-semibold">{t("nav.analytics")}</h1>
      <p className="mt-6 text-lg text-zinc-400">{t("noDataSynced")}</p>
      <p className="mt-2 text-sm text-zinc-500">Manual metrics can be entered via API POST /api/metrics/manual (Phase 1).</p>
    </div>
  );
}