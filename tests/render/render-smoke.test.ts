import { describe, expect, it } from "vitest";
import path from "path";
import { existsSync } from "fs";

const ENABLED = process.env.RENDER_SMOKE === "1";

describe.skipIf(!ENABLED)("render smoke (RENDER_SMOKE=1)", () => {
  it(
    "renders a 3-second slice of mothers-sacrifice",
    async () => {
      const { renderSpecToMp4 } = await import("../../render/scripts/render-pipeline");
      const specPath = path.join(process.cwd(), "render/samples/mothers-sacrifice-smoke.json");
      const outDir = path.join(process.cwd(), "render/out/smoke");
      const meta = await renderSpecToMp4({ specPath, outDir });
      expect(existsSync(meta.paths.video)).toBe(true);
      expect(meta.sha256).toMatch(/^[a-f0-9]{64}$/);
    },
    600_000,
  );
});