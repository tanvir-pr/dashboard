import { createHmac, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/db";
import { SpecSource, ConnectionProvider, ConnectionStatus } from "@prisma/client";
import { createSpecVersion } from "../services/spec-service";

const DASHBOARD_AUTHOR = "Video Dashboard";

export function verifyGithubSignature(payload: string, signature: string | null, secret: string): boolean {
  if (!signature?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", secret).update(payload).digest("hex");
  const theirs = signature.slice("sha256=".length);
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(theirs));
  } catch {
    return false;
  }
}

export async function syncFromGithub(options?: { reason?: string }) {
  const token = process.env.GITHUB_TOKEN;
  const owner = process.env.GITHUB_REPO_OWNER;
  const name = process.env.GITHUB_REPO_NAME;
  const branch = process.env.GITHUB_REPO_BRANCH ?? "main";

  let conn = await prisma.connection.findFirst({ where: { provider: ConnectionProvider.GITHUB } });
  if (!conn) {
    conn = await prisma.connection.create({
      data: {
        provider: ConnectionProvider.GITHUB,
        label: "GitHub",
        status: ConnectionStatus.DISCONNECTED,
        config: { owner, name, branch },
      },
    });
  }

  if (!token || !owner || !name) {
    await prisma.connection.update({
      where: { id: conn.id },
      data: {
        lastError: "GITHUB_TOKEN and repo owner/name not configured — sync simulated (no changes).",
        lastSyncAt: new Date(),
        status: ConnectionStatus.DISCONNECTED,
      },
    });
    return { ok: true, simulated: true, message: "GitHub credentials not set; sync skipped." };
  }

  const cursorKey = `github:${branch}`;
  const cursor = await prisma.syncCursor.findUnique({ where: { scope: cursorKey } });
  const compareUrl = cursor?.cursor
    ? `https://api.github.com/repos/${owner}/${name}/compare/${cursor.cursor}...${branch}`
    : `https://api.github.com/repos/${owner}/${name}/commits?sha=${branch}&per_page=1`;

  try {
    const res = await fetch(compareUrl, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
    });
    if (!res.ok) throw new Error(`GitHub API ${res.status}`);
    const data = await res.json();
    const commits = data.commits ?? (data.sha ? [data] : []);
    let specsImported = 0;

    for (const commit of commits) {
      if (commit.commit?.author?.name === DASHBOARD_AUTHOR) continue;
      const sha = commit.sha ?? data.sha;
      const treeRes = await fetch(
        `https://api.github.com/repos/${owner}/${name}/git/trees/${sha}?recursive=1`,
        { headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" } },
      );
      if (!treeRes.ok) continue;
      const tree = await treeRes.json();
      for (const entry of tree.tree ?? []) {
        const m = entry.path?.match(/^specs\/([^/]+)\/([^/]+)\/scene\.v(\d+)\.json$/);
        if (!m || entry.type !== "blob") continue;
        const [, pageSlug, videoFolder, versionStr] = m;
        const video = await prisma.video.findFirst({
          where: { OR: [{ code: videoFolder }, { repoPath: { contains: videoFolder } }], page: { slug: pageSlug } },
          include: { page: true, specs: { orderBy: { version: "desc" }, take: 1 } },
        });
        if (!video) continue;
        const version = Number(versionStr);
        if (video.specs[0] && video.specs[0].version >= version) continue;

        const raw = await fetch(
          `https://api.github.com/repos/${owner}/${name}/contents/${entry.path}?ref=${sha}`,
          { headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github.raw" } },
        );
        if (!raw.ok) continue;
        const content = JSON.parse(await raw.text()) as Record<string, unknown>;
        await createSpecVersion({
          actor: { type: "SYSTEM" },
          videoCode: video.code,
          content: content as Record<string, unknown>,
          source: SpecSource.REPO,
        });
        specsImported++;
      }
      await prisma.syncCursor.upsert({
        where: { scope: cursorKey },
        create: { scope: cursorKey, cursor: sha, lastRunAt: new Date(), lastStatus: "ok" },
        update: { cursor: sha, lastRunAt: new Date(), lastStatus: "ok", lastError: null },
      });
    }

    await prisma.connection.update({
      where: { id: conn.id },
      data: { status: ConnectionStatus.CONNECTED, lastSyncAt: new Date(), lastError: null },
    });

    return { ok: true, specsImported, reason: options?.reason };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "sync failed";
    await prisma.connection.update({
      where: { id: conn.id },
      data: { lastError: msg, lastSyncAt: new Date(), status: ConnectionStatus.ERROR },
    });
    await prisma.syncCursor.updateMany({
      where: { scope: cursorKey },
      data: { lastStatus: "error", lastError: msg },
    });
    throw e;
  }
}