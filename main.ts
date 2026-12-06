// main.ts — hands the game in for The Last Light of Tanjung Senja.
// Copies game/ and screenshots/ from this repository into the output
// directory, then writes dossier.json with buildDossier from the kit
// library (vendor/makefun-game.ts). Standard library only. Outside the
// grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const CAPS = {
  text_max_bytes: 163840,
  screenshots_max: 4,
  screenshot_max_bytes: 262144,
  game_max_files: 993,
  game_max_bytes: 50331648,
};

const root = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || "/output");

mkdirSync(outDir, { recursive: true });
cpSync(join(root, "game"), join(outDir, "game"), { recursive: true });
cpSync(join(root, "screenshots"), join(outDir, "screenshots"), { recursive: true });

const dossier = await buildDossier(outDir, CAPS);
writeFileSync(join(outDir, "dossier.json"), dossier);

// The dossier must fit the platform cap of 1.5 MiB; fail loudly instead of
// handing in an over-cap entry.
if (dossier.length > 1572864) {
  throw new Error("dossier.json is " + dossier.length + " bytes, over the 1572864 cap");
}
console.log("dossier.json: " + dossier.length + " bytes -> " + join(outDir, "dossier.json"));
