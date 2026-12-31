import { getTranslations } from "next-intl/server";

const keys: Record<string, string> = {
  calendar: "calendar",
  production: "production",
  publishing: "publishing",
  posted: "posted",
  analytics: "analytics",
  assets: "assets",
  sounds: "sounds",
  connections: "connections",
  team: "team",
  audit: "audit",
  settings: "settings",
};

export default async function SectionPage({ name }: { name: string }) {
  const t = await getTranslations("app");
  const key = keys[name] ?? name;
  return (
    <div>
      <h1 className="text-2xl font-semibold">{t(`nav.${key}` as "nav.overview")}</h1>
      <p className="mt-4 text-sm text-zinc-500">Phase 1 screen shell — data wiring continues per spec.</p>
    </div>
  );
}