import { prisma } from "@/lib/db";
import { getSessionActor } from "@/lib/session-actor";
import { redirect } from "next/navigation";
import { authorize, Action } from "@/lib/authorize";

export default async function SettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const actor = await getSessionActor();
  if (!actor || actor.type !== "USER" || !authorize(actor, Action.SETTINGS)) {
    redirect(`/${locale}/overview`);
  }
  const settings = await prisma.setting.findMany({ orderBy: { key: "asc" } });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <table className="w-full text-sm">
        <thead className="text-zinc-500">
          <tr>
            <th>Key</th>
            <th>Value</th>
          </tr>
        </thead>
        <tbody>
          {settings.map((s) => (
            <tr key={s.key} className="border-t border-zinc-800">
              <td className="py-2 font-mono text-xs">{s.key}</td>
              <td className="text-zinc-400">{JSON.stringify(s.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-zinc-500">Org settings are read-only in Phase 1 UI; edit via seed or direct DB.</p>
    </div>
  );
}