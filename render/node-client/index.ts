#!/usr/bin/env node
import { loadConfig } from "./config.js";
import { runLoop, runOnce } from "./render-node.js";

const cfg = loadConfig();
const once = process.argv.includes("--once");

if (once) {
  runOnce(cfg)
    .then((r) => console.log(JSON.stringify(r)))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
} else {
  runLoop(cfg).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}