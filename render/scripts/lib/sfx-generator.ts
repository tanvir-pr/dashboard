import { execSync } from "child_process";
import { mkdirSync, existsSync } from "fs";
import path from "path";

export type SfxCue = { asset: string; atSec: number; gainDb?: number; durationSec?: number };

const DEFAULT_DURATION = 1.2;

/** Procedural-only SFX — no third-party samples. */
export function generateSfxWav(params: { asset: string; outPath: string; durationSec?: number }): void {
  mkdirSync(path.dirname(params.outPath), { recursive: true });
  if (existsSync(params.outPath)) return;

  const d = params.durationSec ?? assetDuration(params.asset);
  const cmd = assetFfmpegCommand(params.asset, d, params.outPath);
  execSync(cmd, { stdio: "pipe" });
}

function assetDuration(asset: string): number {
  if (asset.includes("pad") || asset.includes("bed")) return 8;
  if (asset.includes("heartbeat")) return 0.35;
  if (asset.includes("footstep")) return 0.25;
  if (asset.includes("whoosh")) return 0.6;
  if (asset.includes("rain")) return 6;
  return DEFAULT_DURATION;
}

function assetFfmpegCommand(asset: string, duration: number, outPath: string): string {
  const a = asset.toLowerCase();
  const t = duration.toFixed(3);
  if (a.includes("piano") || (a.includes("warm") && (a.includes("bed") || a.includes("piano")))) {
    return `ffmpeg -y -f lavfi -i sine=frequency=196:duration=${t} -f lavfi -i sine=frequency=294:duration=${t} -filter_complex "[0:a][1:a]amix=inputs=2:duration=longest,lowpass=f=1200,volume=0.08" -ar 48000 -ac 2 -t ${t} "${outPath}"`;
  }
  let filter: string;
  if (a.includes("heartbeat")) {
    filter = `sine=frequency=48:duration=${t},afade=t=in:st=0:d=0.02,afade=t=out:st=${Math.max(0, duration - 0.08)}:d=0.08,volume=0.35`;
  } else if (a.includes("footstep")) {
    filter = `anoisesrc=duration=${t}:color=pink,highpass=f=200,lowpass=f=1200,afade=t=in:st=0:d=0.01,afade=t=out:st=${Math.max(0, duration - 0.05)}:d=0.05,volume=0.22`;
  } else if (a.includes("chime")) {
    filter = `sine=frequency=880:duration=${t},afade=t=in:st=0:d=0.05,afade=t=out:st=${Math.max(0, duration - 0.4)}:d=0.4,volume=0.18`;
  } else if (a.includes("whoosh")) {
    filter = `anoisesrc=duration=${t}:color=white,lowpass=f=900,afade=t=in:st=0:d=0.15,afade=t=out:st=${Math.max(0, duration - 0.25)}:d=0.25,volume=0.12`;
  } else if (a.includes("rain")) {
    filter = `anoisesrc=duration=${t}:color=pink,highpass=f=400,lowpass=f=4000,volume=0.06`;
  } else if (a.includes("door")) {
    filter = `sine=frequency=180:duration=${t},vibrato=f=4,afade=t=out:st=${Math.max(0, duration - 0.2)}:d=0.2,volume=0.15`;
  } else if (a.includes("warm")) {
    filter = `sine=frequency=165:duration=${t},afade=t=in:st=0:d=0.5,afade=t=out:st=${Math.max(0, duration - 0.5)}:d=0.5,volume=0.07`;
  } else {
    filter = `sine=frequency=220:duration=${t},afade=t=in:st=0:d=0.2,afade=t=out:st=${Math.max(0, duration - 0.35)}:d=0.35,volume=0.12`;
  }
  return `ffmpeg -y -f lavfi -i "${filter}" -ar 48000 -ac 2 -t ${t} "${outPath}"`;
}