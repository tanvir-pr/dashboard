#!/usr/bin/env node
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { readFileSync, mkdirSync, writeFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createHash } from "crypto";
import os from "os";
import { validateSceneSpecJson } from "./lib/schema-validator.js";
import type { SceneSpec } from "../src/types/scene-spec.js";
import { mixAudioToVideo, probeVideo } from "./mix-audio.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const renderRoot = path.resolve(__dirname, "..");

function parseArgs(argv: string[]) {
  let specPath = "";
  let outDir = path.join(renderRoot, "out");
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === "--spec" && argv[i + 1]) specPath = argv[++i];
    else if (argv[i] === "--out" && argv[i + 1]) outDir = argv[++i];
  }
  return { specPath, outDir };
}

export async function renderSpecToMp4(params: { specPath: string; outDir: string }) {
  const raw = JSON.parse(readFileSync(params.specPath, "utf8"));
  const validation = validateSceneSpecJson(raw);
  if (!validation.ok) {
    throw new Error(`Spec invalid: ${JSON.stringify(validation.errors)}`);
  }
  const spec = raw as SceneSpec;

  mkdirSync(params.outDir, { recursive: true });
  const workDir = path.join(params.outDir, ".work", spec.videoId);
  mkdirSync(workDir, { recursive: true });

  const entry = path.join(renderRoot, "src/index.ts");
  const bundleLocation = await bundle({ entryPoint: entry, webpackOverride: (c) => c });

  const inputProps = { spec };
  const composition = await selectComposition({
    serveUrl: bundleLocation,
    id: "StoryVideo",
    inputProps,
  });

  const silentPath = path.join(workDir, "silent.mp4");
  const concurrency = Math.min(2, os.cpus().length);

  await renderMedia({
    composition,
    serveUrl: bundleLocation,
    codec: "h264",
    outputLocation: silentPath,
    inputProps,
    concurrency,
    imageFormat: "jpeg",
    pixelFormat: "yuv420p",
  });

  const finalPath = path.join(params.outDir, `${spec.videoId}_v${spec.version}.mp4`);
  const mix = mixAudioToVideo({
    spec,
    silentVideoPath: silentPath,
    workDir: path.join(workDir, "audio"),
    outputPath: finalPath,
  });

  const coverPath = path.join(params.outDir, `${spec.videoId}_v${spec.version}_cover.png`);
  const coverSec = Math.min(spec.cover.atSec, spec.durationSec - 0.1);
  const { execSync } = await import("child_process");
  execSync(
    `ffmpeg -y -ss ${coverSec.toFixed(3)} -i "${finalPath}" -frames:v 1 "${coverPath}"`,
    { stdio: "pipe" },
  );

  const buf = readFileSync(finalPath);
  const sha256 = createHash("sha256").update(buf).digest("hex");
  const qc = probeVideo(finalPath);
  const meta = {
    sha256,
    qc: {
      ...qc,
      loudnessLufs: mix.loudnessLufs,
      truePeakDb: mix.truePeakDb,
    },
    paths: { video: finalPath, cover: coverPath },
  };
  writeFileSync(path.join(params.outDir, `${spec.videoId}_v${spec.version}_meta.json`), JSON.stringify(meta, null, 2));

  return meta;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  const { specPath, outDir } = parseArgs(process.argv);
  if (!specPath) {
    console.error("Usage: render-pipeline.ts --spec <path> [--out <dir>]");
    process.exit(1);
  }
  renderSpecToMp4({ specPath, outDir })
    .then((m) => {
      console.log(JSON.stringify(m, null, 2));
    })
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}