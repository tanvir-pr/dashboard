import type { SceneSpec } from "../types/scene-spec";

export function normToPx(spec: SceneSpec, x: number, y: number): { px: number; py: number } {
  return { px: x * spec.width, py: y * spec.height };
}

export function shotProgress(shotStart: number, shotEnd: number, timeSec: number): number {
  if (shotEnd <= shotStart) return 0;
  return Math.max(0, Math.min(1, (timeSec - shotStart) / (shotEnd - shotStart)));
}

export function actorAccent(asset: string): string | undefined {
  if (asset.includes("child")) return undefined;
  if (asset.includes("mother") || asset.includes("warm")) return "#FFE3A3";
  if (asset.includes("heart")) return "#FF6B6B";
  return undefined;
}

export function actorScale(asset: string, base = 1): number {
  if (asset.includes("child-small")) return base * 0.72;
  if (asset.includes("child")) return base * 0.85;
  return base;
}