import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import path from "path";
import { validateSceneSpecJson } from "../../render/scripts/lib/schema-validator";

const samplesDir = path.join(process.cwd(), "render/samples");

describe("scene-spec schema", () => {
  for (const file of ["mothers-sacrifice.json", "one-more-step-achievement.json"]) {
    it(`validates ${file}`, () => {
      const json = JSON.parse(readFileSync(path.join(samplesDir, file), "utf8"));
      const result = validateSceneSpecJson(json);
      expect(result.ok, JSON.stringify(result.errors)).toBe(true);
    });
  }
});