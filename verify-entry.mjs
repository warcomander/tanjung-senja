// verify-entry.mjs — 12 entry checks for The Last Light of Tanjung Senja.
// Runs main.ts twice (byte-identical dossier), re-checks the dossier with
// the kit library, validates the screenshots, and asserts the four shot
// states from the logic module. Prints "N passed, 0 failed" and exits
// non-zero on any failure.

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync, mkdirSync, rmSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";
import { createGame, applyAction, isWon, scriptedWinActions } from "./game/src/logic.js";

const root = dirname(fileURLToPath(import.meta.url));
const CAPS = {
  text_max_bytes: 163840,
  screenshots_max: 4,
  screenshot_max_bytes: 262144,
  game_max_files: 993,
  game_max_bytes: 50331648,
};

let passed = 0;
let failed = 0;
const failures = [];
const queue = [];

function check(name, fn) {
  queue.push([name, fn]);
}

async function runChecks() {
  for (const [name, fn] of queue) {
    try {
      await fn();
      passed += 1;
      console.log("ok   " + name);
    } catch (e) {
      failed += 1;
      failures.push(name + ": " + e.message);
      console.log("FAIL " + name + " — " + e.message);
    }
  }
}

function eq(a, b, msg) {
  if (a !== b) throw new Error(msg + " (got " + JSON.stringify(a) + ", want " + JSON.stringify(b) + ")");
}

function ok(cond, msg) {
  if (!cond) throw new Error(msg);
}

function listFiles(dir, out) {
  out = out || [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) listFiles(p, out);
    else if (entry.isFile()) out.push(p);
    else throw new Error("non-regular file: " + p);
  }
  return out;
}

// JPEG dimensions via the SOF0/SOF2 marker (no image library needed).
function jpegSize(buf) {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) throw new Error("not a JPEG (bad SOI)");
  if (buf[buf.length - 2] !== 0xff || buf[buf.length - 1] !== 0xd9) throw new Error("not a JPEG (bad EOI)");
  let i = 2;
  while (i < buf.length - 1) {
    if (buf[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marker = buf[i + 1];
    if (marker === 0xc0 || marker === 0xc2) {
      const h = buf.readUInt16BE(i + 5);
      const w = buf.readUInt16BE(i + 7);
      return { w: w, h: h };
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    const len = buf.readUInt16BE(i + 2);
    i += 2 + len;
  }
  throw new Error("no SOF marker found");
}

function runMain(outDir) {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  execFileSync("node", ["main.ts"], {
    cwd: root,
    env: { ...process.env, MAKEFUN_OUTPUT_DIR: outDir },
    stdio: "pipe",
  });
  return readFileSync(join(outDir, "dossier.json"));
}

const dossierA = runMain("/tmp/verify-a");
const dossierB = runMain("/tmp/verify-b");

check("main.ts runs twice to a byte-identical dossier", () => {
  eq(Buffer.compare(dossierA, dossierB), 0, "dossiers differ between runs");
});

check("dossier fits caps, schema, cover and images", () => {
  ok(dossierA.length <= 1572864, "dossier is " + dossierA.length + " bytes");
  const d = JSON.parse(dossierA.toString("utf8"));
  eq(d.schema, "makefun/dossier/v1", "schema");
  eq(d.cover, 0, "cover index");
  eq(d.images.length, 4, "image count");
  ok(d.text.length > 1000, "dossier text suspiciously short");
  ok(d.text.length <= 163840, "dossier text over cap");
});

check("dossier matches a fresh buildDossier from the repo", async () => {
  const fresh = await buildDossier(root, CAPS);
  eq(Buffer.compare(Buffer.from(fresh), dossierA), 0, "dossier differs from library output");
});

check("no forbidden patterns in game/ or main.ts", () => {
  const bad = ["Math.random", "Date.now", "fetch(", "http", "WebSocket", "XMLHttpRequest"];
  const files = listFiles(join(root, "game"));
  files.push(join(root, "main.ts"));
  for (const f of files) {
    const text = readFileSync(f, "utf8");
    for (const pat of bad) {
      if (text.indexOf(pat) !== -1) throw new Error(pat + " found in " + f);
    }
  }
});

check("game/ tree fits caps and index.html is self-contained", () => {
  const p = join(root, "game", "index.html");
  ok(existsSync(p), "index.html missing");
  const info = statSync(p);
  ok(info.size <= 1048576, "index.html over 1 MiB");
  const text = readFileSync(p, "utf8");
  ok(text.indexOf("://") === -1, "index.html has an absolute URL");
  ok(text.indexOf("./src/main.js") !== -1, "index.html does not load main.js");
  const files = listFiles(join(root, "game"));
  let entries = 3; // game/, game/src/ directories
  let bytes = 0;
  for (const f of files) {
    entries += 1;
    bytes += statSync(f).size;
  }
  ok(entries <= 993, "too many game entries: " + entries);
  ok(bytes <= 50331648, "game over 48 MiB");
});

check("4 screenshots, each a 1280x720 JPEG within 256 KiB", () => {
  const names = ["1-cover.jpg", "2-cottage.jpg", "3-lamp.jpg", "4-win.jpg"];
  for (const name of names) {
    const p = join(root, "screenshots", name);
    ok(existsSync(p), name + " missing");
    const buf = readFileSync(p);
    ok(buf.length <= 262144, name + " over 256 KiB");
    const size = jpegSize(buf);
    eq(size.w, 1280, name + " width");
    eq(size.h, 720, name + " height");
  }
});

check("shot 1 state: cliff, key + oil, Squawk line, seagull hover", () => {
  const g = createGame(20261206);
  const actions = [
    { type: "click", id: "nailKey" },
    { type: "click", id: "toCottage" },
    { type: "click", id: "oilShelf" },
    { type: "click", id: "toCliff" },
    { type: "click", id: "telescope" },
    { type: "click", id: "seagull" },
  ];
  for (const a of actions) applyAction(g, a);
  eq(g.scene, "cliff", "scene");
  ok(g.inventory.indexOf("brassKey") !== -1, "no key");
  ok(g.inventory.indexOf("oilCan") !== -1, "no oil");
  eq(g.dialogue.speaker, "SQUAWK", "speaker");
});

check("shot 2 state: cottage, three items, drawer open, Miso second line", () => {
  const g = createGame(20261206);
  const actions = [
    { type: "click", id: "nailKey" },
    { type: "click", id: "toCottage" },
    { type: "click", id: "oilShelf" },
    { type: "click", id: "clothTable" },
    { type: "use", item: "brassKey", id: "drawer" },
    { type: "click", id: "drawer" },
    { type: "click", id: "cat" },
  ];
  for (const a of actions) applyAction(g, a);
  eq(g.scene, "cottage", "scene");
  eq(g.inventory.length, 4, "inventory size");
  eq(g.drawerOpen, true, "drawer closed");
  ok(g.dialogue.text.indexOf("You have everything") !== -1, "not the second Miso line");
});

check("shot 3 state: lamp room, oiled, oil selected, oil-but-no-flame line", () => {
  const g = createGame(20261206);
  const actions = [
    { type: "click", id: "nailKey" },
    { type: "click", id: "toCottage" },
    { type: "click", id: "oilShelf" },
    { type: "click", id: "clothTable" },
    { type: "use", item: "brassKey", id: "drawer" },
    { type: "click", id: "drawer" },
    { type: "click", id: "toCliff" },
    { type: "click", id: "lighthouseDoor" },
    { type: "use", item: "oilCan", id: "lamp" },
    { type: "click", id: "lamp" },
    { type: "select", index: 2 },
  ];
  for (const a of actions) applyAction(g, a);
  eq(g.scene, "lamp", "scene");
  eq(g.lampOiled, true, "not oiled");
  eq(g.lampLit, false, "lit too early");
  eq(g.selected, "oilCan", "oil not selected");
  eq(g.dialogue.text, "It has oil, but no flame. Matches, Mira. Matches.", "dialogue");
});

check("shot 4 state: full scripted win, 16 clicks, 1 hint", () => {
  const g = createGame(20261206);
  for (const a of scriptedWinActions) applyAction(g, a);
  ok(isWon(g), "not won");
  eq(g.clicks, 16, "clicks");
  eq(g.hints, 1, "hints");
  eq(g.inventory.length, 4, "inventory size");
});

check("output dir fits the platform cap", () => {
  const files = listFiles("/tmp/verify-a");
  ok(files.length <= 1000, "too many output entries: " + files.length);
  let bytes = 0;
  for (const f of files) bytes += statSync(f).size;
  ok(bytes <= 67108864, "output over 64 MiB");
});

check("main.ts hands in through the kit library", () => {
  const text = readFileSync(join(root, "main.ts"), "utf8");
  ok(text.indexOf("buildDossier") !== -1, "main.ts does not call buildDossier");
  ok(text.indexOf("vendor/makefun-game.ts") !== -1, "main.ts does not import the kit library");
  ok(text.indexOf("dossier.json") !== -1, "main.ts does not write dossier.json");
});

await runChecks();
console.log("---");
console.log(passed + " passed, " + failed + " failed");
if (failed > 0) {
  for (const f of failures) console.log("FAILED: " + f);
  process.exit(1);
}
