import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { readFileSync } from "fs";
import path from "path";

const schema = JSON.parse(
  readFileSync(path.join(process.cwd(), "schemas/scene-spec.schema.json"), "utf8"),
) as Record<string, unknown>;
import { prisma } from "./db";
import { LicenseType } from "@prisma/client";

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const validateSchema = ajv.compile(schema);

export type ValidationIssue = { path: string; message: string; level: "error" | "warning" };

export async function validateSceneSpec(
  content: Record<string, unknown>,
  ctx: { videoId: string; pageSlug: string; nextVersion: number },
): Promise<{ isValid: boolean; errors: ValidationIssue[]; warnings: ValidationIssue[] }> {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  if (!validateSchema(content)) {
    for (const e of validateSchema.errors ?? []) {
      errors.push({ path: e.instancePath || "/", message: e.message ?? "invalid", level: "error" });
    }
  }

  if (content.videoId !== ctx.videoId) {
    errors.push({ path: "/videoId", message: "Must match dashboard video code", level: "error" });
  }
  if (content.page !== ctx.pageSlug) {
    errors.push({ path: "/page", message: "Must match page slug", level: "error" });
  }
  if (content.version !== ctx.nextVersion) {
    errors.push({ path: "/version", message: `Must be version ${ctx.nextVersion}`, level: "error" });
  }

  const shots = (content.shots as Array<Record<string, unknown>>) ?? [];
  const durationSec = Number(content.durationSec);
  if (shots.length > 0) {
    let prevEnd = 0;
    const ids = new Set<string>();
    for (let i = 0; i < shots.length; i++) {
      const s = shots[i];
      const start = Number(s.startSec);
      const end = Number(s.endSec);
      if (i === 0 && start !== 0) errors.push({ path: `/shots/${i}/startSec`, message: "First shot must start at 0", level: "error" });
      if (i > 0 && start !== prevEnd) {
        errors.push({ path: `/shots/${i}/startSec`, message: "Must equal previous endSec", level: "error" });
      }
      if (end <= start) errors.push({ path: `/shots/${i}/endSec`, message: "Must be > startSec", level: "error" });
      prevEnd = end;
      const sid = String(s.id);
      if (ids.has(sid)) errors.push({ path: `/shots/${i}/id`, message: "Duplicate shot id", level: "error" });
      ids.add(sid);
      const actors = (s.actors as unknown[]) ?? [];
      if (actors.length > 2) errors.push({ path: `/shots/${i}/actors`, message: "Max 2 actors", level: "error" });
    }
    if (Math.abs(prevEnd - durationSec) > 0.001) {
      errors.push({ path: "/durationSec", message: "Last shot endSec must equal durationSec", level: "error" });
    }
  }

  if (shots.length < 8 || shots.length > 12) {
    warnings.push({ path: "/shots", message: "Shot count outside recommended 8–12", level: "warning" });
  }

  await validateAssetsAndSounds(content, errors);

  const coverAt = Number((content.cover as { atSec?: number })?.atSec);
  if (!Number.isNaN(coverAt) && coverAt >= durationSec) {
    errors.push({ path: "/cover/atSec", message: "Must be < durationSec", level: "error" });
  }

  return { isValid: errors.length === 0, errors, warnings };
}

async function validateAssetsAndSounds(content: Record<string, unknown>, errors: ValidationIssue[]) {
  const keys = collectAssetKeys(content);
  for (const key of keys.assets) {
    const asset = await prisma.asset.findUnique({ where: { key }, include: { license: true } });
    if (!asset) errors.push({ path: "/shots", message: `Missing asset key: ${key}`, level: "error" });
    else if (asset.deprecatedAt) {
      // warning only - handled separately
    }
  }
  for (const key of keys.sounds) {
    const sound = await prisma.sound.findUnique({ where: { key }, include: { license: true } });
    if (!sound) errors.push({ path: "/audio", message: `Missing sound key: ${key}`, level: "error" });
    else if (sound.copyrightRisk) errors.push({ path: "/audio", message: `Sound flagged copyright risk: ${key}`, level: "error" });
    else if (!sound.license || sound.license.type === LicenseType.UNKNOWN) {
      errors.push({ path: "/audio", message: `Sound license unknown: ${key}`, level: "error" });
    }
  }
}

function collectAssetKeys(content: Record<string, unknown>): { assets: string[]; sounds: string[] } {
  const assets = new Set<string>();
  const sounds = new Set<string>();
  const shots = (content.shots as Array<Record<string, unknown>>) ?? [];
  for (const s of shots) {
    for (const a of (s.actors as Array<{ asset?: string }>) ?? []) {
      if (a.asset) assets.add(a.asset);
    }
    for (const p of (s.props as Array<{ asset?: string }>) ?? []) {
      if (p.asset) assets.add(p.asset);
    }
    for (const fx of (s.sfx as Array<{ asset?: string }>) ?? []) {
      if (fx.asset) sounds.add(fx.asset);
    }
  }
  const audio = content.audio as { musicBed?: { asset?: string } | null };
  if (audio?.musicBed?.asset) sounds.add(audio.musicBed.asset);
  return { assets: [...assets], sounds: [...sounds] };
}