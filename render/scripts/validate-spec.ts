#!/usr/bin/env node
import { readFileSync } from "fs";
import { validateSceneSpecJson } from "./lib/schema-validator.js";

const file = process.argv[2];
if (!file) {
  console.error("Usage: validate-spec.ts <spec.json>");
  process.exit(1);
}
const json = JSON.parse(readFileSync(file, "utf8"));
const result = validateSceneSpecJson(json);
if (!result.ok) {
  console.error(JSON.stringify(result.errors, null, 2));
  process.exit(1);
}
console.log("OK");