import { afterAll, describe, expect, it } from "vitest";
import { readFileSync, mkdirSync, rmSync } from "fs";
import path from "path";
import { execSync } from "child_process";
import type { SceneSpec } from "../../render/src/types/scene-spec";
import { collectSfxCues, mixAudioToVideo } from "../../render/scripts/mix-audio";
import { generateSfxWav } from "../../render/scripts/lib/sfx-generator";

describe("audio mix", () => {
  it("generates procedural sfx wav", () => {
    const out = path.join(process.cwd(), "render/out/test-audio/soft-tone.wav");
    mkdirSync(path.dirname(out), { recursive: true });
    generateSfxWav({ asset: "soft-tone", outPath: out, durationSec: 0.5 });
    const probe = execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 "${out}"`, { encoding: "utf8" });
    expect(Number(probe.trim())).toBeGreaterThan(0.2);
  });

  it("mixes cues onto silent video and normalizes", () => {
    const spec = JSON.parse(
      readFileSync(path.join(process.cwd(), "render/samples/mothers-sacrifice.json"), "utf8"),
    ) as SceneSpec;
    const cues = collectSfxCues(spec);
    expect(cues.length).toBeGreaterThan(3);

    const work = path.join(process.cwd(), "render/out/test-mix");
    mkdirSync(work, { recursive: true });
    const silent = path.join(work, "silent.mp4");
    execSync(
      `ffmpeg -y -f lavfi -i color=c=black:s=1080x1920:d=2 -r 30 -c:v libx264 -pix_fmt yuv420p -an "${silent}"`,
      { stdio: "ignore" },
    );
    const shortSpec = { ...spec, durationSec: 2, shots: spec.shots.slice(0, 2) };
    shortSpec.shots[1] = { ...shortSpec.shots[1], endSec: 2 };
    const out = path.join(work, "mixed.mp4");
    const result = mixAudioToVideo({
      spec: shortSpec,
      silentVideoPath: silent,
      workDir: path.join(work, "audio"),
      outputPath: out,
    });
    expect(result.outputPath).toBe(out);
    const hasAudio = execSync(`ffprobe -v error -select_streams a -show_entries stream=codec_type -of csv=p=0 "${out}"`, {
      encoding: "utf8",
    }).trim();
    expect(hasAudio).toBe("audio");
  }, 60_000);
});

afterAll(() => {
  try {
    rmSync(path.join(process.cwd(), "render/out/test-audio"), { recursive: true, force: true });
  } catch {
    // ignore
  }
});