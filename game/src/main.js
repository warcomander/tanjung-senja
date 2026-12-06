// THE LAST LIGHT OF TANJUNG SENJA — input, loop, shot presets.
// Loads the logic and the renderer, runs the frame loop, and exposes the
// game for the screenshot harness. Shot presets (?shot=1..4) replay fixed
// action lists, freeze the animation tick, and hold one hover so the gold
// outline and its label are visible in the screenshot.
import {
  createGame,
  clickHotspot,
  useItemOn,
  selectItem,
  askHint,
  applyAction,
  SCRIPTED_WIN_ACTIONS,
  hotspotAt,
  hotspotById,
} from './logic.js';
import { render, W, H } from './render.js';
import { createAudio, ensureAudio, playSound, startWaves, setMuted } from './audio.js';

const params = new URLSearchParams(window.location.search);
const shotNum = parseInt(params.get('shot') || '0', 10);
const seed = parseInt(params.get('seed') || '1', 10);
const isShot = shotNum >= 1 && shotNum <= 4;

const canvas = document.getElementById('game');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');

const game = createGame(Number.isFinite(seed) ? seed : 1);
const audio = createAudio(game.seed);
let titleShown = !isShot;
let hoverId = null;
let frames = 0;

// --- Shot presets -------------------------------------------------------
// Each preset replays its action list from a fresh game, then freezes the
// tick at 240 (a frame where the rain, the lightning and the sea all read)
// and holds one hover.
function centerOf(id) {
  const hs = hotspotById(id);
  return { x: hs.x + hs.w / 2, y: hs.y + hs.h / 2 };
}

function applyShotPreset(n) {
  if (n === 1) {
    // Cover: cliff, telescope examined, Squawk talked to, key + oil in
    // the inventory, Squawk's line in the box, seagull hovered.
    const actions = ['telescope', 'seagull', 'nailKey', 'toCottage', 'oilShelf', 'toCliff', 'seagull'];
    for (const id of actions) {
      const p = centerOf(id);
      clickHotspot(game, p.x, p.y);
    }
    hoverId = 'seagull';
  } else if (n === 2) {
    // Cottage: oil + cloth + matches taken, drawer open, Miso's second
    // line in the box, cat hovered.
    const p1 = centerOf('nailKey');
    clickHotspot(game, p1.x, p1.y);
    const p2 = centerOf('toCottage');
    clickHotspot(game, p2.x, p2.y);
    const p3 = centerOf('oilShelf');
    clickHotspot(game, p3.x, p3.y);
    const p4 = centerOf('clothTable');
    clickHotspot(game, p4.x, p4.y);
    useItemOn(game, 'brassKey', 'drawer');
    const p5 = centerOf('drawer');
    clickHotspot(game, p5.x, p5.y);
    const p6 = centerOf('cat');
    clickHotspot(game, p6.x, p6.y);
    hoverId = 'cat';
  } else if (n === 3) {
    // Lamp room: lamp oiled, oil can selected, "It has oil, but no
    // flame." in the box, glass chimney with its oil level, lamp hovered.
    const p1 = centerOf('nailKey');
    clickHotspot(game, p1.x, p1.y);
    const p2 = centerOf('toCottage');
    clickHotspot(game, p2.x, p2.y);
    const p3 = centerOf('oilShelf');
    clickHotspot(game, p3.x, p3.y);
    const p4 = centerOf('clothTable');
    clickHotspot(game, p4.x, p4.y);
    useItemOn(game, 'brassKey', 'drawer');
    const p5 = centerOf('drawer');
    clickHotspot(game, p5.x, p5.y);
    const p6 = centerOf('toCliff');
    clickHotspot(game, p6.x, p6.y);
    const p7 = centerOf('lighthouseDoor');
    clickHotspot(game, p7.x, p7.y);
    useItemOn(game, 'oilCan', 'lamp');
    const p8 = centerOf('lamp');
    clickHotspot(game, p8.x, p8.y);
    selectItem(game, 'oilCan');
    hoverId = 'lamp';
  } else if (n === 4) {
    // The full scripted win: beam sweeping out the window, banner, four
    // items, the crank line, "Solved in 16 clicks · 1 hint".
    for (const action of SCRIPTED_WIN_ACTIONS) applyAction(game, action);
    hoverId = null;
  }
  game.tick = 240;
}

if (isShot) applyShotPreset(shotNum);

// --- Input --------------------------------------------------------------
function canvasPoint(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - rect.left) / rect.width) * W,
    y: ((ev.clientY - rect.top) / rect.height) * H,
  };
}

function playEvent(ev) {
  if (ev && ev.sound) playSound(audio, ev.sound);
}

function handleClick(x, y) {
  // Inventory strip: slots, then the two buttons.
  if (y >= 636) {
    for (let i = 0; i < 4; i++) {
      const sx = 120 + i * 104;
      if (x >= sx && x < sx + 92 && y >= 652 && y < 716) {
        const itemId = game.inventory[i];
        if (itemId) {
          selectItem(game, itemId);
          playSound(audio, 'click');
        }
        return;
      }
    }
    if (x >= 1030 && x < 1142 && y >= 652 && y < 716) {
      const ev = askHint(game);
      playEvent(ev);
      return;
    }
    if (x >= 1156 && x < 1260 && y >= 652 && y < 716) {
      setMuted(audio, !audio.muted);
      playSound(audio, 'click');
      return;
    }
    return;
  }
  // Play area: a selected item is used on the hotspot; otherwise a plain click.
  const hs = hotspotAt(game, x, y);
  if (!hs) return;
  if (game.selected) {
    const itemId = game.selected;
    const ev = useItemOn(game, itemId, hs.id);
    game.selected = null;
    playEvent(ev);
  } else {
    const ev = clickHotspot(game, x, y);
    playEvent(ev);
  }
}

canvas.addEventListener('pointerdown', (ev) => {
  ensureAudio(audio);
  if (titleShown) {
    titleShown = false;
    startWaves(audio);
    return;
  }
  const p = canvasPoint(ev);
  handleClick(p.x, p.y);
});

canvas.addEventListener('pointermove', (ev) => {
  if (isShot || titleShown) return;
  const p = canvasPoint(ev);
  const hs = hotspotAt(game, p.x, p.y);
  const id = hs ? hs.id : null;
  if (id !== hoverId) {
    hoverId = id;
    canvas.style.cursor = id ? 'pointer' : 'default';
  }
});

window.addEventListener('keydown', (ev) => {
  if (ev.key === 'h' || ev.key === 'H') {
    if (titleShown) return;
    ensureAudio(audio);
    playEvent(askHint(game));
  } else if (ev.key === 'm' || ev.key === 'M') {
    setMuted(audio, !audio.muted);
  } else if (ev.key >= '1' && ev.key <= '4') {
    const idx = parseInt(ev.key, 10) - 1;
    const itemId = game.inventory[idx];
    if (itemId) selectItem(game, itemId);
  }
});

// --- Loop ---------------------------------------------------------------
function frame() {
  if (!isShot) game.tick += 1;
  render(ctx, game, { hover: hoverId, title: titleShown, muted: audio.muted });
  frames += 1;
  if (frames === 3) window.__shotReady = true;
  window.requestAnimationFrame(frame);
}

window.__game = game;
window.__shotReady = false;
window.requestAnimationFrame(frame);
