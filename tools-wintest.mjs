// tools-wintest.mjs — 25 logic tests for The Last Light of Tanjung Senja.
// Pure Node: imports game/src/logic.js only. Prints "N passed, 0 failed"
// and exits non-zero on any failure.

import {
  createGame,
  clickHotspot,
  useItemOn,
  selectItem,
  askHint,
  hotspotAt,
  isWon,
  progressIndex,
  scriptedWinActions,
  applyAction,
  HOTSPOTS,
  SQUAWK_LINES,
  HINT_LINES,
  winStatsLine,
} from "./game/src/logic.js";

let passed = 0;
let failed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log("ok   " + name);
  } catch (e) {
    failed += 1;
    failures.push(name + ": " + e.message);
    console.log("FAIL " + name + " — " + e.message);
  }
}

function eq(a, b, msg) {
  if (a !== b) throw new Error(msg + " (got " + JSON.stringify(a) + ", want " + JSON.stringify(b) + ")");
}

function ok(cond, msg) {
  if (!cond) throw new Error(msg);
}

// Reach the lamp room with all three cottage items in hand.
function lampReady(seed) {
  const g = createGame(seed);
  applyAction(g, { type: "click", id: "nailKey" });
  applyAction(g, { type: "click", id: "toCottage" });
  applyAction(g, { type: "click", id: "oilShelf" });
  applyAction(g, { type: "click", id: "clothTable" });
  applyAction(g, { type: "use", item: "brassKey", id: "drawer" });
  applyAction(g, { type: "click", id: "drawer" });
  applyAction(g, { type: "click", id: "toCliff" });
  applyAction(g, { type: "click", id: "lighthouseDoor" });
  return g;
}

function runScripted(seed) {
  const g = createGame(seed);
  for (const a of scriptedWinActions) applyAction(g, a);
  return g;
}

// 1-4: the canonical 16-action solution wins on four seeds.
for (const seed of [1, 2, 7, 42]) {
  test("scripted win on seed " + seed, () => {
    const g = runScripted(seed);
    ok(isWon(g), "not won");
    eq(g.clicks, 16, "clicks");
    eq(g.hints, 1, "hints");
    eq(g.inventory.length, 4, "inventory size");
    eq(winStatsLine(g), "Solved in 16 clicks · 1 hint · Thank you for playing!", "stats line");
    eq(g.dialogue.text.slice(0, 17), "The crank turns —", "win dialogue");
  });
}

test("cottage locked without the key", () => {
  const g = createGame(1);
  clickHotspot(g, "toCottage");
  eq(g.scene, "cliff", "scene moved without key");
  ok(g.dialogue.text.indexOf("locked") !== -1, "no locked line");
});

test("taking the brass key", () => {
  const g = createGame(1);
  clickHotspot(g, "nailKey");
  ok(g.inventory.indexOf("brassKey") !== -1, "key not in inventory");
  ok(g.keyTaken, "keyTaken flag");
  eq(g.selected, "brassKey", "key auto-selected");
});

test("drawer stays locked on plain click", () => {
  const g = createGame(1);
  clickHotspot(g, "nailKey");
  clickHotspot(g, "toCottage");
  clickHotspot(g, "drawer");
  eq(g.drawerOpen, false, "drawer opened without key use");
  ok(g.dialogue.text.indexOf("Locked") !== -1, "no locked line");
});

test("drawer unlocks with the key, then gives matches", () => {
  const g = createGame(1);
  clickHotspot(g, "nailKey");
  clickHotspot(g, "toCottage");
  useItemOn(g, "brassKey", "drawer");
  ok(g.drawerOpen, "drawer not open");
  ok(g.dialogue.text.indexOf("Click!") !== -1, "no unlock line");
  clickHotspot(g, "drawer");
  ok(g.inventory.indexOf("matches") !== -1, "no matches");
});

test("matches on a dry lamp fail with a joke", () => {
  const g = lampReady(1);
  useItemOn(g, "matches", "lamp");
  eq(g.lampLit, false, "dry lamp lit");
  ok(g.dialogue.text.indexOf("eyebrows") !== -1, "no dry-lamp joke");
});

test("oil can oils the lamp", () => {
  const g = lampReady(1);
  useItemOn(g, "oilCan", "lamp");
  eq(g.lampOiled, true, "not oiled");
  ok(g.dialogue.text.indexOf("Glug") !== -1, "no oil line");
});

test("matches light an oiled lamp", () => {
  const g = lampReady(1);
  useItemOn(g, "oilCan", "lamp");
  useItemOn(g, "matches", "lamp");
  eq(g.lampLit, true, "not lit");
  ok(g.dialogue.text.indexOf("Fwoosh") !== -1, "no ignite line");
});

test("cloth on the lens before lighting fails", () => {
  const g = lampReady(1);
  useItemOn(g, "lensCloth", "lens");
  eq(g.lensClean, false, "lens cleaned before lighting");
  ok(g.dialogue.text.indexOf("Light the lamp first") !== -1, "no fail line");
});

test("cloth cleans the lens after lighting", () => {
  const g = lampReady(1);
  useItemOn(g, "oilCan", "lamp");
  useItemOn(g, "matches", "lamp");
  useItemOn(g, "lensCloth", "lens");
  eq(g.lensClean, true, "not clean");
  ok(g.dialogue.text.indexOf("gleams") !== -1, "no polish line");
});

test("crank before lighting fails", () => {
  const g = lampReady(1);
  clickHotspot(g, "crank");
  eq(g.won, false, "won without light");
  ok(g.dialogue.text.indexOf("squeaks") !== -1, "no crank-fail line");
});

test("crank with a dirty lit lens fails", () => {
  const g = lampReady(1);
  useItemOn(g, "oilCan", "lamp");
  useItemOn(g, "matches", "lamp");
  clickHotspot(g, "crank");
  eq(g.won, false, "won with dirty lens");
  ok(g.dialogue.text.indexOf("filthy lens") !== -1, "no dirty-lens line");
});

test("crank with a lit clean lens wins", () => {
  const g = lampReady(1);
  useItemOn(g, "oilCan", "lamp");
  useItemOn(g, "matches", "lamp");
  useItemOn(g, "lensCloth", "lens");
  clickHotspot(g, "crank");
  ok(isWon(g), "not won");
});

test("all 22 hotspots hit at their centre", () => {
  eq(HOTSPOTS.length, 22, "hotspot count");
  for (const h of HOTSPOTS) {
    const g = createGame(1);
    g.scene = h.scene;
    const cx = h.x + h.w / 2;
    const cy = h.y + h.h / 2;
    eq(hotspotAt(g, cx, cy), h.id, "centre miss for " + h.id);
  }
});

test("hotspotAt returns null outside every hotspot", () => {
  const g = createGame(1);
  g.scene = "cliff";
  eq(hotspotAt(g, 640, 620), null, "false positive on cliff floor");
  g.scene = "lamp";
  eq(hotspotAt(g, 640, 620), null, "false positive on lamp floor");
});

test("Squawk remembers progress", () => {
  const fresh = createGame(1);
  clickHotspot(fresh, "seagull");
  eq(fresh.dialogue.text, SQUAWK_LINES[0], "no-key line");
  const won = runScripted(1);
  won.scene = "cliff";
  clickHotspot(won, "seagull");
  eq(won.dialogue.text, SQUAWK_LINES[7], "won line");
  ok(SQUAWK_LINES[0] !== SQUAWK_LINES[7], "lines identical");
});

test("wrong combination gives a funny line", () => {
  const g = createGame(1);
  clickHotspot(g, "nailKey");
  useItemOn(g, "brassKey", "seagull");
  ok(g.dialogue.text.indexOf("seagull") !== -1, "no seagull joke");
  eq(g.won, false, "wrong combo won");
});

test("cottage pickups work in any order", () => {
  const g = createGame(1);
  clickHotspot(g, "nailKey");
  clickHotspot(g, "toCottage");
  clickHotspot(g, "clothTable");
  useItemOn(g, "brassKey", "drawer");
  clickHotspot(g, "drawer");
  clickHotspot(g, "oilShelf");
  eq(g.inventory.length, 4, "parallel pickups failed");
  eq(progressIndex(g), 3, "progress not at all-items");
});

test("navigation across all three scenes", () => {
  const g = createGame(1);
  clickHotspot(g, "nailKey");
  clickHotspot(g, "toCottage");
  eq(g.scene, "cottage", "not in cottage");
  clickHotspot(g, "toCliff");
  eq(g.scene, "cliff", "not back on cliff");
  clickHotspot(g, "lighthouseDoor");
  eq(g.scene, "lamp", "not in lamp room");
  clickHotspot(g, "stairsDown");
  eq(g.scene, "cliff", "not back down");
});

test("hints follow progress", () => {
  const g = createGame(1);
  const first = askHint(g);
  eq(first, HINT_LINES[0], "first hint");
  ok(first.indexOf("key") !== -1, "first hint is not about the key");
  const won = runScripted(1);
  const last = askHint(won);
  eq(last, HINT_LINES[7], "won hint");
  eq(won.hints, 2, "hint count after win + hint");
});

test("radio toggles on and off", () => {
  const g = createGame(1);
  clickHotspot(g, "nailKey");
  clickHotspot(g, "toCottage");
  clickHotspot(g, "radio");
  eq(g.radioOn, true, "radio did not turn on");
  ok(g.dialogue.speaker === "RADIO", "radio line speaker");
  clickHotspot(g, "radio");
  eq(g.radioOn, false, "radio did not turn off");
});

test("determinism: same seed, same scripted win, identical state", () => {
  const a = JSON.stringify(runScripted(5));
  const b = JSON.stringify(runScripted(5));
  eq(a, b, "states differ");
});

console.log("---");
console.log(passed + " passed, " + failed + " failed");
if (failed > 0) {
  for (const f of failures) console.log("FAILED: " + f);
  process.exit(1);
}
