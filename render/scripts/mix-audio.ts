import { execSync } from "child_process";
import { mkdirSync, writeFileSync, rmSync } from "fs";
import path from "path";
import type { SceneSpec } from "../src/types/scene-spec.js";
import { generateSfxWav, type SfxCue } from "./lib/sfx-generator.js";

export type MixResult = {
  outputPath: string;
  loudnessLufs?: number;
  truePeakDb?: number;
};

export function collectSfxCues(spec: SceneSpec): SfxCue[] {
  const cues: SfxCue[] = [];
  for (const shot of spec.shots) {
    for (const fx of shot.sfx ?? []) {
      cues.push({ asset: fx.asset, atSec: fx.atSec, gainDb: fx.gainDb ?? 0 });
    }
  }
  return cues.sort((a, b) => a.atSec - b.atSec);
}

export function mixAudioToVideo(params: {
  spec: SceneSpec;
  silentVideoPath: string;
  workDir: string;
  outputPath: string;
  /** Optional CC0 file overrides: asset key -> absolute wav/mp3 path (must include license out of band). */
  assetFiles?: Record<string, string>;
}): MixResult {
  const { spec, silentVideoPath, workDir, outputPath } = params;
  mkdirSync(workDir, { recursive: true });
  mkdirSync(path.dirname(outputPath), { recursive: true });

  const cues = collectSfxCues(spec);
  const inputs: string[] = [];
  const filterParts: string[] = [];
  let inputIndex = 0;

  const bed = spec.audio.musicBed;
  if (bed?.asset) {
    const bedPath = path.join(workDir, `bed_${bed.asset}.wav`);
    if (params.assetFiles?.[bed.asset]) {
      inputs.push(params.assetFiles[bed.asset]);
    } else {
      generateSfxWav({ asset: bed.asset, outPath: bedPath, durationSec: spec.durationSec + 1 });
      inputs.push(bedPath);
    }
    const gain = bed.gainDb ?? 0;
    const fadeIn = bed.fadeInSec ?? 0.8;
    const fadeOut = bed.fadeOutSec ?? 1.2;
    filterParts.push(
      `[${inputIndex}]afade=t=in:st=0:d=${fadeIn},afade=t=out:st=${Math.max(0, spec.durationSec - fadeOut)}:d=${fadeOut},volume=${dbToLinear(gain)}[bed]`,
    );
    inputIndex++;
  }

  const sfxLabels: string[] = [];
  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i];
    const sfxPath = path.join(workDir, `sfx_${i}_${cue.asset}.wav`);
    if (params.assetFiles?.[cue.asset]) {
      inputs.push(params.assetFiles[cue.asset]);
    } else {
      generateSfxWav({ asset: cue.asset, outPath: sfxPath });
      inputs.push(sfxPath);
    }
    const label = `s${i}`;
    const delayMs = Math.max(0, Math.floor(cue.atSec * 1000));
    const gain = cue.gainDb ?? 0;
    filterParts.push(`[${inputIndex}]adelay=${delayMs}|${delayMs},volume=${dbToLinear(gain)}[${label}]`);
    sfxLabels.push(`[${label}]`);
    inputIndex++;
  }

  const mixInputs = [...(bed ? ["[bed]"] : []), ...sfxLabels];
  let mixedAudioPath: string;

  if (mixInputs.length === 0) {
    mixedAudioPath = path.join(workDir, "silence.wav");
    execSync(
      `ffmpeg -y -f lavfi -i anullsrc=r=48000:cl=stereo -t ${spec.durationSec} "${mixedAudioPath}"`,
      { stdio: "pipe" },
    );
  } else {
    const mixStage =
      mixInputs.length === 1
        ? `${mixInputs[0]}anull[m]`
        : `${mixInputs.join("")}amix=inputs=${mixInputs.length}:duration=longest:dropout_transition=0[m]`;
    const loudnorm = `[m]loudnorm=I=${spec.audio.targetLufs}:TP=${spec.audio.truePeakDb}:LRA=7:print_format=json[n]`;
    const filterScript = [...filterParts, mixStage, loudnorm].join(";");

    const filterFile = path.join(workDir, "filter.txt");
    writeFileSync(filterFile, filterScript);

    const inputArgs = inputs.map((p) => `-i "${p}"`).join(" ");
    mixedAudioPath = path.join(workDir, "mixed.wav");
    execSync(
      `ffmpeg -y ${inputArgs} -filter_complex_script "${filterFile}" -map "[n]" -ar 48000 "${mixedAudioPath}"`,
      { stdio: "pipe" },
    );
  }

  execSync(
    `ffmpeg -y -i "${silentVideoPath}" -i "${mixedAudioPath}" -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart "${outputPath}"`,
    { stdio: "pipe" },
  );

  let loudnessLufs: number | undefined;
  let truePeakDb: number | undefined;
  try {
    const analysis = execSync(
      `ffmpeg -hide_banner -i "${outputPath}" -af loudnorm=I=${spec.audio.targetLufs}:TP=${spec.audio.truePeakDb}:print_format=json -f null - 2>&1`,
      { encoding: "utf8" },
    );
    const jsonMatch = analysis.match(/\{[\s\S]*"input_i"[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as { input_i?: string; input_tp?: string };
      loudnessLufs = parsed.input_i ? Number(parsed.input_i) : undefined;
      truePeakDb = parsed.input_tp ? Number(parsed.input_tp) : undefined;
    }
  } catch {
    // optional QC readout
  }

  return { outputPath, loudnessLufs, truePeakDb };
}

function dbToLinear(db: number): number {
  return Number(Math.pow(10, db / 20).toFixed(4));
}

export function probeVideo(filePath: string): {
  durationSec: number;
  width: number;
  height: number;
  fps: number;
  hasAudio: boolean;
} {
  const json = execSync(
    `ffprobe -v quiet -print_format json -show_streams -show_format "${filePath}"`,
    { encoding: "utf8" },
  );
  const data = JSON.parse(json) as {
    streams: Array<{ codec_type: string; width?: number; height?: number; r_frame_rate?: string }>;
    format: { duration?: string };
  };
  const v = data.streams.find((s) => s.codec_type === "video");
  const a = data.streams.find((s) => s.codec_type === "audio");
  const fpsParts = (v?.r_frame_rate ?? "30/1").split("/").map(Number);
  const fps = fpsParts[1] ? fpsParts[0] / fpsParts[1] : 30;
  return {
    durationSec: Number(data.format.duration ?? 0),
    width: v?.width ?? 1080,
    height: v?.height ?? 1920,
    fps,
    hasAudio: Boolean(a),
  };
}