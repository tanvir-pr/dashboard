import { getSessionActor } from "@/lib/session-actor";
import { redirect } from "next/navigation";
import { authorize, Action } from "@/lib/authorize";
import { prisma } from "@/lib/db";

export default async function AuditPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const actor = await getSessionActor();
  if (!actor || actor.type !== "USER" || !authorize(actor, Action.AUDIT)) {
    redirect(`/${locale}/overview`);
  }
  const items = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200 });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Audit log</h1>
      <div className="overflow-auto rounded border border-zinc-800">
        <table className="w-full text-left text-xs">
          <thead className="bg-zinc-900 text-zinc-500">
            <tr>
              <th className="p-2">Time</th>
              <th>Action</th>
              <th>Summary</th>
              <th>Actor</th>
            </tr>
          </thead>
          <tbody>
            {items.map((a) => (
              <tr key={a.id} className="border-t border-zinc-800">
                <td className="p-2 whitespace-nowrap">{a.createdAt.toISOString()}</td>
                <td>{a.action}</td>
                <td>{a.summary}</td>
                <td>
                  {a.actorType} {a.actorLabel ?? a.actorId ?? ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}