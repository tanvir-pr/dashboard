import { prisma } from "@/lib/db";
import { ConnectionProvider } from "@prisma/client";
import { GithubSyncButton } from "@/components/github-sync-button";

export default async function ConnectionsPage() {
  const github = await prisma.connection.findFirst({ where: { provider: ConnectionProvider.GITHUB } });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Connections</h1>
      <div className="rounded border border-zinc-800 p-4 text-sm">
        <p className="font-medium">GitHub</p>
        <p className="text-zinc-400">Status: {github?.status ?? "DISCONNECTED"}</p>
        <p className="text-zinc-500">Last sync: {github?.lastSyncAt?.toISOString() ?? "Unavailable"}</p>
        <p className="text-xs text-amber-400">{github?.lastError}</p>
        <GithubSyncButton />
        <p className="mt-2 text-xs text-zinc-500">
          Set GITHUB_TOKEN, GITHUB_REPO_OWNER, GITHUB_REPO_NAME for live sync (§9). Without credentials, sync is
          simulated.
        </p>
      </div>
      <p className="text-sm text-zinc-500">YouTube / Meta: Phase 2. TikTok: manual only.</p>
    </div>
  );
}