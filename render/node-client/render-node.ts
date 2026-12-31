import { execSync } from "child_process";
import { mkdirSync, writeFileSync, copyFileSync } from "fs";
import path from "path";
import { createHash } from "crypto";
import { readFileSync } from "fs";
import { DashboardClient } from "./dashboard-client.js";
import type { NodeConfig } from "./config.js";
import { localRenderPackage } from "./config.js";

export async function runOnce(cfg: NodeConfig) {
  if (!cfg.nodeToken) {
    throw new Error("NODE_TOKEN is required");
  }
  const client = new DashboardClient(cfg);
  let currentJobId: string | null = null;
  let lastResult = "ok";

  try {
    await client.heartbeat({ currentJobId: null, lastRunResult: "ok" });
    const claim = await client.claimNext();
    if (!claim) return { processed: 0 };

    currentJobId = claim.job.id;
    await client.heartbeat({ currentJobId, lastRunResult: "ok" });
    await client.progress(claim.job.id, {
      status: "RENDERING",
      logs: [{ level: "info", message: "claimed" }],
    });

    const workDir = path.join(localRenderPackage(), "out", "node", claim.job.id);
    mkdirSync(workDir, { recursive: true });
    const specPath = path.join(workDir, "spec.json");
    writeFileSync(specPath, JSON.stringify(claim.spec, null, 2));

    const renderCmd = `npx tsx scripts/render-pipeline.ts --spec "${specPath}" --out "${workDir}"`;
    execSync(renderCmd, {
      cwd: localRenderPackage(),
      stdio: "pipe",
      env: { ...process.env, REMOTION_GL: process.env.REMOTION_GL ?? "angle" },
    });

    const spec = claim.spec as { videoId: string; version: number; page?: string };
    const videoFile = path.join(workDir, `${spec.videoId}_v${spec.version}.mp4`);
    const coverFile = path.join(workDir, `${spec.videoId}_v${spec.version}_cover.png`);
    const buf = readFileSync(videoFile);
    const sha256 = createHash("sha256").update(buf).digest("hex");

    await client.progress(claim.job.id, {
      status: "UPLOADING",
      logs: [{ level: "info", message: "uploading" }],
    });

    const uploaded = await client.uploadFiles(claim.job.id, {
      videoPath: videoFile,
      coverPath: coverFile,
    });

    const metaPath = path.join(workDir, `${spec.videoId}_v${spec.version}_meta.json`);
    const qc = JSON.parse(readFileSync(metaPath, "utf8")).qc;

    await client.complete(claim.job.id, {
      files: { videoKey: uploaded.files.videoKey, coverKey: uploaded.files.coverKey },
      reportedSha256: sha256,
      qc,
    });

    const page = String((claim.spec as { page?: string }).page ?? "unknown");
    const date = new Date().toISOString().slice(0, 10);
    const destDir = path.join(cfg.outputRoot, page, date);
    mkdirSync(destDir, { recursive: true });
    copyFileSync(videoFile, path.join(destDir, "final.mp4"));

    const logPath = path.join(workDir, "render.log");
    writeFileSync(logPath, `ok ${new Date().toISOString()} job=${claim.job.id}`);
    currentJobId = null;
    return { processed: 1, jobId: claim.job.id };
  } catch (e) {
    lastResult = e instanceof Error ? e.message : String(e);
    if (currentJobId) {
      try {
        await client.fail(currentJobId, lastResult);
      } catch {
        // retry next heartbeat
      }
    }
    await client.heartbeat({ currentJobId: null, lastRunResult: lastResult });
    throw e;
  } finally {
    await client.heartbeat({ currentJobId: null, lastRunResult: lastResult });
  }
}

export async function runLoop(cfg: NodeConfig) {
  while (true) {
    try {
      const result = await runOnce(cfg);
      if (result.processed === 0) {
        await new Promise((r) => setTimeout(r, cfg.pollIntervalMs));
      }
    } catch {
      await new Promise((r) => setTimeout(r, cfg.pollIntervalMs));
    }
  }
}