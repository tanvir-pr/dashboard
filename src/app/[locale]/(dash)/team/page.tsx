import { prisma } from "@/lib/db";
import { getSessionActor } from "@/lib/session-actor";
import { redirect } from "next/navigation";
import { authorize, Action } from "@/lib/authorize";

export default async function TeamPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const actor = await getSessionActor();
  if (!actor || actor.type !== "USER" || !authorize(actor, Action.MANAGE_TEAM)) {
    redirect(`/${locale}/overview`);
  }
  const users = await prisma.user.findMany({ orderBy: { email: "asc" } });
  const keys = await prisma.apiKey.findMany({ orderBy: { createdAt: "desc" } });

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Team & access</h1>
      <section>
        <h2 className="mb-2 text-lg font-medium">Users</h2>
        <table className="w-full text-sm">
          <thead className="text-zinc-500">
            <tr>
              <th>Email</th>
              <th>Role</th>
              <th>Approve</th>
              <th>Publish</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t border-zinc-800">
                <td className="py-2">{u.email}</td>
                <td>{u.role}</td>
                <td>{u.role === "OWNER" || u.canApprove ? "yes" : "—"}</td>
                <td>{u.role === "OWNER" || u.canPublish ? "yes" : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-zinc-500">Invite and role edits: use API / owner tools (Phase 1 read-only list).</p>
      </section>
      <section>
        <h2 className="mb-2 text-lg font-medium">Agent API keys</h2>
        <ul className="text-sm text-zinc-400">
          {keys.map((k) => (
            <li key={k.id}>
              {k.name} — scopes: {(k.scopes as string[]).join(", ")}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}