import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.resolve(__dirname, "../../../schemas/scene-spec.schema.json");

const schema = JSON.parse(readFileSync(schemaPath, "utf8")) as Record<string, unknown>;
const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const validate = ajv.compile(schema);

export function validateSceneSpecJson(content: unknown): { ok: boolean; errors: { path: string; message: string }[] } {
  const errors: { path: string; message: string }[] = [];
  if (!validate(content)) {
    for (const e of validate.errors ?? []) {
      errors.push({ path: e.instancePath || "/", message: e.message ?? "invalid" });
    }
    return { ok: false, errors };
  }

  const spec = content as {
    shots: Array<{ startSec: number; endSec: number; id: string }>;
    durationSec: number;
  };
  let prevEnd = 0;
  const ids = new Set<string>();
  for (let i = 0; i < spec.shots.length; i++) {
    const s = spec.shots[i];
    if (i === 0 && s.startSec !== 0) {
      errors.push({ path: `/shots/${i}/startSec`, message: "First shot must start at 0" });
    }
    if (i > 0 && s.startSec !== prevEnd) {
      errors.push({ path: `/shots/${i}/startSec`, message: "Must equal previous endSec" });
    }
    if (s.endSec <= s.startSec) {
      errors.push({ path: `/shots/${i}/endSec`, message: "Must be > startSec" });
    }
    if (ids.has(s.id)) errors.push({ path: `/shots/${i}/id`, message: "Duplicate id" });
    ids.add(s.id);
    prevEnd = s.endSec;
  }
  if (Math.abs(prevEnd - spec.durationSec) > 0.001) {
    errors.push({ path: "/durationSec", message: "Last shot endSec must equal durationSec" });
  }

  return { ok: errors.length === 0, errors };
}