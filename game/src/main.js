// game/src/main.js — input, game loop and shot presets.
// Loads as a module from game/index.html. Exposes window.__game and sets
// window.__shotReady after 3 frames in shot mode (?shot=1..4).

import {
  createGame,
  clickHotspot,
  useItemOn,
  selectItem,
  askHint,
  hotspotAt,
  applyAction,
  scriptedWinActions,
  isWon,
} from "./logic.js";
import { drawScene, HINT_BTN, SOUND_BTN, INV_SLOTS } from "./render.js";
import {
  ensureAudio,
  playClick,
  playPickup,
  playUnlock,
  playCaw,
  playMeow,
  playIgnite,
  playFanfare,
  startAmbient,
  setMuted,
  isMuted,
} from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(window.location.search);
const shotParam = params.get("shot");
const shotMode = shotParam === "1" || shotParam === "2" || shotParam === "3" || shotParam === "4";
const shotNum = shotMode ? parseInt(shotParam, 10) : 0;

const state = createGame(20261206);
window.__game = state;

// Shot presets: the exact states the four screenshots capture. Each freezes
// one hover so the gold outline and label tooltip are visible in the shot.
const SHOT_PRESETS = {
  1: {
    hover: "seagull",
    actions: [
      { type: "click", id: "nailKey" },
      { type: "click", id: "toCottage" },
      { type: "click", id: "oilShelf" },
      { type: "click", id: "toCliff" },
      { type: "click", id: "telescope" },
      { type: "click", id: "seagull" },
    ],
  },
  2: {
    hover: "cat",
    actions: [
      { type: "click", id: "nailKey" },
      { type: "click", id: "toCottage" },
      { type: "click", id: "oilShelf" },
      { type: "click", id: "clothTable" },
      { type: "use", item: "brassKey", id: "drawer" },
      { type: "click", id: "drawer" },
      { type: "click", id: "cat" },
    ],
  },
  3: {
    hover: "lamp",
    actions: [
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
    ],
  },
  4: { hover: null, actions: scriptedWinActions },
};

if (shotMode) {
  const preset = SHOT_PRESETS[shotNum];
  state.started = true;
  for (const a of preset.actions) applyAction(state, a);
  state.hover = preset.hover;
  state.tick = 240;
}

function pointFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * 1280,
    y: ((e.clientY - rect.top) / rect.height) * 720,
  };
}

function inRect(p, r) {
  return p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
}

function soundForAction(before, id) {
  if (isWon(state)) {
    playFanfare();
    return;
  }
  if (state.lampLit && !before.lampLit) {
    playIgnite();
    return;
  }
  if ((state.drawerOpen && !before.drawerOpen) || (state.cottageOpen && !before.cottageOpen)) {
    playUnlock();
    return;
  }
  if (state.inventory.length > before.inventory.length) {
    playPickup();
    return;
  }
  if (id === "seagull") playCaw();
  else if (id === "cat") playMeow();
  else playClick();
}

function snapshot(s) {
  return {
    lampLit: s.lampLit,
    drawerOpen: s.drawerOpen,
    cottageOpen: s.cottageOpen,
    inventory: s.inventory.slice(),
  };
}

canvas.addEventListener("click", (e) => {
  ensureAudio();
  if (!state.started) {
    state.started = true;
    startAmbient();
    playClick();
    return;
  }
  const p = pointFromEvent(e);
  if (p.y >= 636) {
    if (inRect(p, HINT_BTN)) {
      askHint(state);
      playClick();
      return;
    }
    if (inRect(p, SOUND_BTN)) {
      setMuted(!isMuted());
      playClick();
      return;
    }
    for (let i = 0; i < INV_SLOTS.length; i++) {
      if (inRect(p, INV_SLOTS[i])) {
        const item = state.inventory[i];
        if (item) {
          state.selected = state.selected === item ? null : item;
          playClick();
        }
        return;
      }
    }
    return;
  }
  const id = hotspotAt(state, p.x, p.y);
  if (!id) return;
  const before = snapshot(state);
  if (state.selected) {
    const item = state.selected;
    useItemOn(state, item, id);
    state.selected = null;
  } else {
    clickHotspot(state, id);
  }
  soundForAction(before, id);
});

canvas.addEventListener("pointermove", (e) => {
  if (shotMode) return;
  const p = pointFromEvent(e);
  state.hover = p.y < 636 ? hotspotAt(state, p.x, p.y) : null;
});

document.addEventListener("keydown", (e) => {
  if (!state.started) return;
  const k = e.key.toLowerCase();
  if (k === "h") {
    askHint(state);
    playClick();
  } else if (k === "m") {
    setMuted(!isMuted());
    playClick();
  } else if (k >= "1" && k <= "4") {
    selectItem(state, parseInt(k, 10));
    playClick();
  }
});

let frames = 0;
function frame() {
  if (!shotMode) state.tick += 1;
  drawScene(ctx, state);
  frames += 1;
  if (shotMode && frames >= 3) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
