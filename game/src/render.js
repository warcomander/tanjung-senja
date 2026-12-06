// game/src/render.js — canvas 2D painting for The Last Light of Tanjung Senja.
// No assets, no network. Animation phase comes from state.tick only, so a
// frozen tick means a frozen frame. All decorative scatter is seeded from
// state.seed, so two runs with the same seed paint the same pixels.

import { CANVAS_W, CANVAS_H, PLAY_H, HOTSPOTS, ITEMS, WIN_BANNER, WIN_SUB, winStatsLine, mulberry32 } from "./logic.js";

export const HINT_BTN = { x: 1020, y: 648, w: 100, h: 44 };
export const SOUND_BTN = { x: 1130, y: 648, w: 110, h: 44 };
export const INV_SLOTS = [
  { x: 170, y: 648, w: 92, h: 64 },
  { x: 274, y: 648, w: 92, h: 64 },
  { x: 378, y: 648, w: 92, h: 64 },
  { x: 482, y: 648, w: 92, h: 64 },
];

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxW) {
  const words = text.split(" ");
  const lines = [];
  let line = "";
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 2);
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Mira, the player character: teal dress, yellow sash, dark hair in a bun.
// (x, y) is the ground point under her feet; she stands about 110px tall.
export function drawMira(ctx, x, y, tick) {
  const bob = Math.sin(tick / 25) * 2;
  const top = y - 110 + bob;
  ctx.fillStyle = "#e8b98a";
  ellipse(ctx, x, top + 22, 11, 12); // head
  ctx.fillStyle = "#2b2118";
  ctx.beginPath();
  ctx.arc(x, top + 16, 11, Math.PI, 0);
  ctx.fill();
  ellipse(ctx, x, top + 4, 6, 6); // bun
  ctx.fillStyle = "#1f8a8a";
  ctx.beginPath();
  ctx.moveTo(x - 13, top + 34);
  ctx.lineTo(x + 13, top + 34);
  ctx.lineTo(x + 22, y);
  ctx.lineTo(x - 22, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f2c230";
  ctx.fillRect(x - 13, top + 52, 26, 7); // sash
  ctx.fillStyle = "#e8b98a";
  ctx.fillRect(x - 18, top + 38, 6, 26); // arms
  ctx.fillRect(x + 12, top + 38, 6, 26);
  ctx.fillStyle = "#2b2118";
  ctx.fillRect(x - 8, y - 2, 6, 4); // shoes
  ctx.fillRect(x + 2, y - 2, 6, 4);
  ctx.fillStyle = "#1a1a1a";
  ctx.fillRect(x - 6, top + 20, 2, 3); // eyes
  ctx.fillRect(x + 4, top + 20, 2, 3);
}

// Small vector icons for the inventory strip.
export function drawItemIcon(ctx, item, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 64, s / 64);
  if (item === "brassKey") {
    ctx.strokeStyle = "#f2c230";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(22, 22, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(30, 30);
    ctx.lineTo(48, 48);
    ctx.moveTo(42, 42);
    ctx.lineTo(48, 36);
    ctx.moveTo(46, 46);
    ctx.lineTo(52, 40);
    ctx.stroke();
  } else if (item === "oilCan") {
    ctx.fillStyle = "#3f7d4e";
    rr(ctx, 12, 24, 34, 26, 5);
    ctx.fill();
    ctx.fillStyle = "#2c5a37";
    ctx.fillRect(40, 18, 14, 10);
    ctx.beginPath();
    ctx.moveTo(46, 18);
    ctx.lineTo(56, 8);
    ctx.lineTo(60, 12);
    ctx.lineTo(50, 22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#f2c230";
    ctx.fillRect(12, 24, 34, 5);
  } else if (item === "matches") {
    ctx.fillStyle = "#b03a2e";
    rr(ctx, 10, 18, 44, 30, 3);
    ctx.fill();
    ctx.fillStyle = "#f5f0e1";
    ctx.fillRect(16, 24, 4, 18);
    ctx.fillRect(26, 24, 4, 18);
    ctx.fillRect(36, 24, 4, 18);
    ctx.fillStyle = "#f2c230";
    ctx.fillRect(16, 20, 4, 5);
    ctx.fillRect(26, 20, 4, 5);
    ctx.fillRect(36, 20, 4, 5);
  } else if (item === "lensCloth") {
    ctx.fillStyle = "#8fa3b8";
    rr(ctx, 10, 16, 44, 32, 4);
    ctx.fill();
    ctx.fillStyle = "#6d8299";
    ctx.fillRect(10, 26, 44, 4);
    ctx.fillRect(10, 36, 44, 4);
    ctx.strokeStyle = "#5a6e82";
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 16, 44, 32);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Cliff scene
// ---------------------------------------------------------------------------

function drawCliff(ctx, state) {
  const tick = state.tick;
  const sky = ctx.createLinearGradient(0, 0, 0, 420);
  sky.addColorStop(0, "#2b1b4d");
  sky.addColorStop(0.55, "#7a3b63");
  sky.addColorStop(1, "#e8825a");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, 420);
  // Stars, seeded so they never move between runs.
  const rnd = mulberry32(state.seed);
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 40; i++) {
    const sx = rnd() * CANVAS_W;
    const sy = rnd() * 180;
    const sr = 0.6 + rnd() * 1.2;
    ctx.globalAlpha = 0.35 + rnd() * 0.5;
    ellipse(ctx, sx, sy, sr, sr);
  }
  ctx.globalAlpha = 1;
  // Low sun.
  ctx.fillStyle = "#ffb347";
  ellipse(ctx, 1050, 300, 42, 42);
  ctx.fillStyle = "#ffcf7d";
  ellipse(ctx, 1050, 300, 30, 30);
  // Sea with three animated wave rows.
  ctx.fillStyle = "#1d3a5f";
  ctx.fillRect(0, 380, CANVAS_W, 256);
  ctx.strokeStyle = "#7fb2d9";
  ctx.lineWidth = 2;
  for (let row = 0; row < 3; row++) {
    const wy = 410 + row * 34;
    ctx.globalAlpha = 0.75 - row * 0.18;
    ctx.beginPath();
    for (let x = 0; x <= CANVAS_W; x += 16) {
      const yy = wy + Math.sin(x / 55 + tick / 28 + row * 2) * 5;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Fishing boat on the horizon.
  ctx.fillStyle = "#3a2a1c";
  ctx.beginPath();
  ctx.moveTo(100, 240);
  ctx.lineTo(270, 240);
  ctx.lineTo(250, 262);
  ctx.lineTo(120, 262);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(176, 200, 6, 42);
  ctx.fillStyle = "#f5f0e1";
  ctx.beginPath();
  ctx.moveTo(182, 204);
  ctx.lineTo(232, 236);
  ctx.lineTo(182, 236);
  ctx.closePath();
  ctx.fill();
  // Cliff ground.
  ctx.fillStyle = "#4a3226";
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.lineTo(0, PLAY_H);
  ctx.lineTo(CANVAS_W, PLAY_H);
  ctx.lineTo(CANVAS_W, 500);
  ctx.lineTo(900, 480);
  ctx.lineTo(420, 470);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#5d4030";
  ctx.fillRect(0, 500, CANVAS_W, 10);
  // Cottage silhouette, far left.
  ctx.fillStyle = "#33241c";
  ctx.fillRect(60, 400, 110, 80);
  ctx.beginPath();
  ctx.moveTo(50, 402);
  ctx.lineTo(115, 360);
  ctx.lineTo(180, 402);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffcf7d";
  ctx.fillRect(96, 428, 18, 22);
  ctx.fillRect(132, 428, 18, 22);
  // Lighthouse: striped tower centre-right, door at its base.
  ctx.fillStyle = "#f5f0e1";
  ctx.fillRect(540, 170, 140, 360);
  ctx.fillStyle = "#c0392b";
  ctx.fillRect(540, 230, 140, 46);
  ctx.fillRect(540, 330, 140, 46);
  ctx.fillRect(540, 430, 140, 46);
  ctx.fillStyle = "#2c2c34";
  ctx.fillRect(528, 140, 164, 34);
  ctx.fillStyle = "#3a3a44";
  ellipse(ctx, 610, 138, 78, 16);
  ctx.fillStyle = "#22222a";
  ctx.fillRect(596, 96, 28, 44);
  // Dead lamp glass: dark, no glow yet.
  ctx.fillStyle = "#1c1c22";
  ctx.fillRect(600, 102, 20, 32);
  // Door.
  ctx.fillStyle = "#5d3a1a";
  rr(ctx, 556, 330, 104, 200, 8);
  ctx.fill();
  ctx.fillStyle = "#f2c230";
  ellipse(ctx, 648, 440, 5, 5);
  // Brass key on its nail, until taken.
  if (!state.keyTaken) {
    ctx.strokeStyle = "#8a8a8a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(691, 268);
    ctx.lineTo(691, 282);
    ctx.stroke();
    drawItemIcon(ctx, "brassKey", 668, 282, 46);
  }
  // Telescope on a tripod.
  ctx.strokeStyle = "#8a6d2f";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(222, 400);
  ctx.lineTo(206, 470);
  ctx.moveTo(222, 400);
  ctx.lineTo(238, 470);
  ctx.moveTo(222, 400);
  ctx.lineTo(222, 470);
  ctx.stroke();
  ctx.fillStyle = "#c9a227";
  ctx.save();
  ctx.translate(222, 400);
  ctx.rotate(-0.5);
  ctx.fillRect(-52, -10, 104, 20);
  ctx.fillStyle = "#2c4a6b";
  ctx.fillRect(48, -10, 8, 20);
  ctx.restore();
  // Seagull on a post.
  ctx.fillStyle = "#6b4a2f";
  ctx.fillRect(924, 400, 12, 70);
  ctx.fillStyle = "#f5f5f5";
  ellipse(ctx, 930, 380, 26, 16);
  ellipse(ctx, 930, 352, 13, 13);
  ctx.fillStyle = "#f2a541";
  ctx.beginPath();
  ctx.moveTo(942, 350);
  ctx.lineTo(956, 354);
  ctx.lineTo(942, 358);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#1a1a1a";
  ctx.fillRect(934, 348, 3, 3);
  // Crab.
  ctx.fillStyle = "#c0392b";
  ellipse(ctx, 1075, 524, 26, 16);
  ctx.fillRect(1046, 500, 8, 12);
  ctx.fillRect(1096, 500, 8, 12);
  ctx.fillStyle = "#1a1a1a";
  ctx.fillRect(1066, 516, 3, 3);
  ctx.fillRect(1080, 516, 3, 3);
  // Driftwood.
  ctx.strokeStyle = "#7a5a3a";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(310, 528);
  ctx.quadraticCurveTo(360, 508, 420, 526);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(350, 520);
  ctx.lineTo(368, 500);
  ctx.stroke();
  drawMira(ctx, 470, 522, tick);
}

// ---------------------------------------------------------------------------
// Cottage scene
// ---------------------------------------------------------------------------

function drawCottage(ctx, state) {
  const tick = state.tick;
  // Warm walls and wooden floor.
  ctx.fillStyle = "#6b4a2f";
  ctx.fillRect(0, 0, CANVAS_W, 470);
  ctx.fillStyle = "#8a5a33";
  ctx.fillRect(0, 470, CANVAS_W, 166);
  ctx.strokeStyle = "#6b4423";
  ctx.lineWidth = 2;
  for (let y = 490; y < PLAY_H; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CANVAS_W, y);
    ctx.stroke();
  }
  // Big dusk window with a low sun.
  ctx.fillStyle = "#2b1b4d";
  rr(ctx, 480, 90, 320, 220, 10);
  ctx.fill();
  const wsky = ctx.createLinearGradient(0, 90, 0, 310);
  wsky.addColorStop(0, "#3a2560");
  wsky.addColorStop(1, "#e8825a");
  ctx.fillStyle = wsky;
  ctx.fillRect(488, 98, 304, 204);
  ctx.fillStyle = "#ffb347";
  ellipse(ctx, 700, 250, 34, 34);
  ctx.strokeStyle = "#4a3226";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(640, 98);
  ctx.lineTo(640, 302);
  ctx.moveTo(488, 200);
  ctx.lineTo(792, 200);
  ctx.stroke();
  // Warm light pool from the hanging lantern.
  const glow = ctx.createRadialGradient(640, 120, 10, 640, 120, 330);
  glow.addColorStop(0, "rgba(255, 207, 125, 0.30)");
  glow.addColorStop(1, "rgba(255, 207, 125, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(240, 0, 800, 470);
  // Hanging lantern.
  ctx.strokeStyle = "#2c2c34";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(640, 0);
  ctx.lineTo(640, 62);
  ctx.stroke();
  ctx.fillStyle = "#2c2c34";
  rr(ctx, 622, 62, 36, 52, 6);
  ctx.fill();
  ctx.fillStyle = "#ffcf7d";
  rr(ctx, 628, 70, 24, 36, 4);
  ctx.fill();
  // Portrait of the old keeper.
  ctx.fillStyle = "#c9a227";
  ctx.fillRect(110, 150, 120, 150);
  ctx.fillStyle = "#3a5a7a";
  ctx.fillRect(118, 158, 104, 134);
  ctx.fillStyle = "#e8b98a";
  ellipse(ctx, 170, 210, 22, 26);
  ctx.fillStyle = "#f5f0e1";
  ellipse(ctx, 170, 272, 30, 14);
  ctx.fillStyle = "#e8e8e8";
  ellipse(ctx, 170, 182, 24, 8);
  // Desk with the locked drawer.
  ctx.fillStyle = "#5d3a1a";
  ctx.fillRect(220, 380, 220, 90);
  ctx.fillStyle = "#4a2c12";
  ctx.fillRect(220, 380, 220, 12);
  ctx.fillStyle = "#6b4423";
  ctx.fillRect(250, 400, 150, 62);
  ctx.strokeStyle = "#2c2c34";
  ctx.lineWidth = 2;
  ctx.strokeRect(250, 400, 150, 62);
  ctx.fillStyle = "#f2c230";
  ellipse(ctx, 325, 431, 7, 7);
  if (state.drawerOpen) {
    ctx.fillStyle = "#3a2410";
    ctx.fillRect(258, 408, 134, 46);
    if (!state.matchesTaken) drawItemIcon(ctx, "matches", 292, 408, 64);
  }
  // Shelf with the oil can and the green jar.
  ctx.fillStyle = "#4a3226";
  ctx.fillRect(640, 340, 180, 14);
  if (!state.oilTaken) drawItemIcon(ctx, "oilCan", 660, 250, 110);
  ctx.fillStyle = "#2e6b34";
  rr(ctx, 760, 276, 44, 64, 6);
  ctx.fill();
  ctx.fillStyle = "#f5f0e1";
  ctx.fillRect(764, 296, 36, 24);
  ctx.fillStyle = "#1a1a1a";
  ctx.font = "bold 7px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("DO NOT", 782, 306);
  ctx.fillText("DRINK", 782, 315);
  ctx.textAlign = "left";
  // Table with the lens cloth.
  ctx.fillStyle = "#5d3a1a";
  ctx.fillRect(900, 430, 180, 60);
  ctx.fillStyle = "#4a2c12";
  ctx.fillRect(900, 430, 180, 10);
  if (!state.clothTaken) drawItemIcon(ctx, "lensCloth", 920, 400, 110);
  // Rug and Miso the cat.
  ctx.fillStyle = "#7a3b63";
  ellipse(ctx, 535, 510, 110, 26);
  ctx.fillStyle = "#9b4a7d";
  ellipse(ctx, 535, 510, 80, 18);
  ctx.fillStyle = "#e8823a";
  ellipse(ctx, 535, 500, 44, 16);
  ellipse(ctx, 500, 488, 16, 14);
  ctx.beginPath();
  ctx.moveTo(488, 478);
  ctx.lineTo(492, 464);
  ctx.lineTo(498, 476);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(506, 476);
  ctx.lineTo(510, 462);
  ctx.lineTo(516, 476);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#c25e1e";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(560, 496);
  ctx.quadraticCurveTo(590, 486, 596, 502);
  ctx.stroke();
  // Radio.
  ctx.fillStyle = "#4a3226";
  rr(ctx, 1040, 250, 110, 100, 8);
  ctx.fill();
  ctx.fillStyle = "#8a6d4b";
  ctx.beginPath();
  ctx.arc(1072, 300, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#2c2c34";
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(1052, 300 + i * 8);
    ctx.lineTo(1092, 300 + i * 8);
    ctx.stroke();
  }
  ctx.fillStyle = "#f2c230";
  ellipse(ctx, 1130, 272, 7, 7);
  // Cold stove with a kettle.
  ctx.fillStyle = "#2c2c34";
  rr(ctx, 800, 450, 130, 90, 8);
  ctx.fill();
  ctx.fillStyle = "#1a1a1a";
  ctx.fillRect(820, 480, 90, 40);
  ctx.fillStyle = "#8a8a8a";
  ellipse(ctx, 880, 442, 26, 16);
  ctx.beginPath();
  ctx.moveTo(904, 436);
  ctx.quadraticCurveTo(920, 430, 918, 448);
  ctx.stroke();
  drawMira(ctx, 620, 522, tick);
}

// ---------------------------------------------------------------------------
// Lamp room scene
// ---------------------------------------------------------------------------

function drawLamp(ctx, state) {
  const tick = state.tick;
  ctx.fillStyle = "#14101f";
  ctx.fillRect(0, 0, CANVAS_W, PLAY_H);
  // Round room wall.
  ctx.fillStyle = "#1e1830";
  ctx.beginPath();
  ctx.arc(640, 330, 330, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#2e2547";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(640, 330, 330, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#241d3a";
  ctx.fillRect(0, 470, CANVAS_W, 166);
  // Storm window with rain, lightning and the little boat.
  const flash = tick % 240 < 10 ? 0.22 : 0;
  ctx.fillStyle = "#0d1526";
  rr(ctx, 180, 180, 180, 160, 8);
  ctx.fill();
  ctx.fillStyle = "#22344f";
  ctx.fillRect(188, 188, 164, 144);
  if (flash > 0) {
    ctx.fillStyle = "rgba(255, 255, 220, " + flash + ")";
    ctx.fillRect(188, 188, 164, 144);
  }
  ctx.strokeStyle = "rgba(180, 210, 240, 0.55)";
  ctx.lineWidth = 2;
  const rainRnd = mulberry32(state.seed + 77);
  for (let i = 0; i < 14; i++) {
    const rx = 188 + rainRnd() * 150;
    const ry = 188 + ((tick * 4 + i * 53) % 140);
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 4, ry + 12);
    ctx.stroke();
  }
  ctx.fillStyle = "#0a0a12";
  ctx.beginPath();
  ctx.moveTo(240, 316);
  ctx.lineTo(310, 316);
  ctx.lineTo(300, 328);
  ctx.lineTo(250, 328);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(272, 296, 4, 22);
  // Fresnel lens: concentric glass arcs, bright silver once clean.
  const lensCx = 645;
  const lensCy = 195;
  ctx.strokeStyle = state.lensClean ? "#dfe9f2" : "#6d7a86";
  ctx.lineWidth = state.lensClean ? 5 : 4;
  for (let r = 18; r <= 62; r += 11) {
    ctx.beginPath();
    ctx.arc(lensCx, lensCy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = state.lensClean ? "rgba(223, 233, 242, 0.25)" : "rgba(109, 122, 134, 0.20)";
  ctx.beginPath();
  ctx.arc(lensCx, lensCy, 62, 0, Math.PI * 2);
  ctx.fill();
  // Pre-aim beam: lit and clean but not yet aimed — a dim cone at the ceiling.
  if (state.lampLit && state.lensClean && !state.won) {
    const beam = ctx.createLinearGradient(645, 195, 645, 0);
    beam.addColorStop(0, "rgba(255, 240, 180, 0.35)");
    beam.addColorStop(1, "rgba(255, 240, 180, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(615, 195);
    ctx.lineTo(675, 195);
    ctx.lineTo(720, 0);
    ctx.lineTo(570, 0);
    ctx.closePath();
    ctx.fill();
  }
  // Win beam: sweeping out the storm window across the sea.
  if (state.won) {
    const beam = ctx.createLinearGradient(645, 195, 180, 260);
    beam.addColorStop(0, "rgba(255, 244, 190, 0.85)");
    beam.addColorStop(1, "rgba(255, 244, 190, 0.05)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(620, 170);
    ctx.lineTo(660, 220);
    ctx.lineTo(180, 330);
    ctx.lineTo(180, 190);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255, 244, 190, 0.25)";
    ctx.fillRect(188, 188, 164, 144);
  }
  // The great lamp on its pedestal, with a glass chimney.
  ctx.fillStyle = "#3a3348";
  ctx.fillRect(600, 500, 90, 30);
  ctx.fillStyle = "#2c2536";
  ctx.fillRect(585, 470, 120, 34);
  ctx.fillStyle = "rgba(200, 220, 235, 0.28)";
  rr(ctx, 590, 300, 110, 170, 26);
  ctx.fill();
  ctx.strokeStyle = "#8a93a3";
  ctx.lineWidth = 3;
  ctx.stroke();
  if (state.lampOiled) {
    ctx.fillStyle = "#d88f2a";
    ctx.fillRect(598, 420, 94, 42);
  }
  if (state.lampLit) {
    const flick = Math.sin(tick / 9) * 3;
    ctx.fillStyle = "#ff9d2e";
    ctx.beginPath();
    ctx.moveTo(645, 350 + flick);
    ctx.quadraticCurveTo(625, 390, 645, 420);
    ctx.quadraticCurveTo(665, 390, 645, 350 + flick);
    ctx.fill();
    ctx.fillStyle = "#ffe9a8";
    ctx.beginPath();
    ctx.moveTo(645, 372);
    ctx.quadraticCurveTo(635, 396, 645, 415);
    ctx.quadraticCurveTo(655, 396, 645, 372);
    ctx.fill();
    const glow = ctx.createRadialGradient(645, 385, 8, 645, 385, 190);
    glow.addColorStop(0, "rgba(255, 200, 90, 0.30)");
    glow.addColorStop(1, "rgba(255, 200, 90, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(455, 195, 380, 380);
  }
  // Crank wheel on the right.
  ctx.strokeStyle = "#8a6d2f";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(985, 435, 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(985, 435);
  ctx.lineTo(985, 393);
  ctx.moveTo(985, 435);
  ctx.lineTo(1021, 456);
  ctx.moveTo(985, 435);
  ctx.lineTo(949, 456);
  ctx.stroke();
  ctx.fillStyle = "#5d3a1a";
  ellipse(ctx, 985, 435, 10, 10);
  // Keeper's logbook.
  ctx.fillStyle = "#7a5a2e";
  rr(ctx, 1030, 450, 130, 80, 6);
  ctx.fill();
  ctx.fillStyle = "#f5f0e1";
  ctx.fillRect(1040, 458, 110, 64);
  ctx.strokeStyle = "#8a8a8a";
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(1048, 472 + i * 12);
    ctx.lineTo(1142, 472 + i * 12);
    ctx.stroke();
  }
  // Stairs down, left edge.
  ctx.fillStyle = "#2c2536";
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(30, 400 + i * 26, 80 - i * 8, 12);
  }
  drawMira(ctx, 420, 500, tick);
}

// ---------------------------------------------------------------------------
// Overlays: dialogue, inventory, hover, win banner, title
// ---------------------------------------------------------------------------

function drawDialogue(ctx, state) {
  ctx.fillStyle = "rgba(10, 8, 20, 0.92)";
  rr(ctx, 16, 556, 1248, 68, 12);
  ctx.fill();
  ctx.strokeStyle = "#f2c230";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "#f2c230";
  ctx.font = "bold 14px Georgia, serif";
  ctx.fillText(state.dialogue.speaker, 36, 580);
  ctx.fillStyle = "#f5f0e1";
  ctx.font = "16px Georgia, serif";
  const lines = wrapText(ctx, state.dialogue.text, 1200);
  ctx.fillText(lines[0] || "", 36, 604);
  if (lines[1]) ctx.fillText(lines[1], 36, 622);
}

function drawInventory(ctx, state) {
  ctx.fillStyle = "#171226";
  ctx.fillRect(0, PLAY_H, CANVAS_W, 84);
  ctx.fillStyle = "#f2c230";
  ctx.font = "bold 15px Georgia, serif";
  ctx.fillText("INVENTORY", 24, 676);
  for (let i = 0; i < 4; i++) {
    const slot = INV_SLOTS[i];
    const item = state.inventory[i];
    ctx.strokeStyle = item && state.selected === item ? "#f2c230" : "#6d6580";
    ctx.lineWidth = item && state.selected === item ? 3 : 1.5;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(slot.x, slot.y, slot.w, slot.h);
    ctx.setLineDash([]);
    if (item) {
      drawItemIcon(ctx, item, slot.x + 22, slot.y + 6, 48);
      ctx.fillStyle = "#f5f0e1";
      ctx.font = "10px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(ITEMS[item].name, slot.x + slot.w / 2, slot.y + 58);
      ctx.textAlign = "left";
    }
  }
  for (const btn of [HINT_BTN, SOUND_BTN]) {
    ctx.fillStyle = "#2e2547";
    rr(ctx, btn.x, btn.y, btn.w, btn.h, 8);
    ctx.fill();
    ctx.strokeStyle = "#f2c230";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#f2c230";
    ctx.font = "bold 15px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(btn === HINT_BTN ? "HINT" : "SOUND", btn.x + btn.w / 2, btn.y + 28);
    ctx.textAlign = "left";
  }
  ctx.fillStyle = "#8a8299";
  ctx.font = "11px Georgia, serif";
  ctx.fillText("H hint · M sound · 1-4 select", 640, 676);
}

function drawHotspotMarks(ctx, state) {
  const pulse = 1 + Math.sin(state.tick / 20) * 0.25;
  for (const h of HOTSPOTS) {
    if (h.scene !== state.scene) continue;
    const cx = h.x + h.w / 2;
    const cy = h.y + h.h / 2;
    ctx.fillStyle = "rgba(242, 194, 48, 0.9)";
    ellipse(ctx, cx, cy, 5 * pulse, 5 * pulse);
    ctx.strokeStyle = "rgba(242, 194, 48, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 10 * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (state.hover) {
    const h = HOTSPOTS.find((k) => k.id === state.hover);
    if (h && h.scene === state.scene) {
      ctx.save();
      ctx.strokeStyle = "#f2c230";
      ctx.lineWidth = 3;
      ctx.shadowColor = "#f2c230";
      ctx.shadowBlur = 12;
      ctx.strokeRect(h.x, h.y, h.w, h.h);
      ctx.restore();
      ctx.font = "bold 14px Georgia, serif";
      const tw = ctx.measureText(h.label).width + 20;
      const tx = Math.max(8, Math.min(CANVAS_W - tw - 8, h.x + h.w / 2 - tw / 2));
      const ty = Math.max(8, h.y - 34);
      ctx.fillStyle = "rgba(10, 8, 20, 0.92)";
      rr(ctx, tx, ty, tw, 26, 8);
      ctx.fill();
      ctx.fillStyle = "#f2c230";
      ctx.textAlign = "center";
      ctx.fillText(h.label, tx + tw / 2, ty + 18);
      ctx.textAlign = "left";
    }
  }
}

function drawWinBanner(ctx, state) {
  ctx.fillStyle = "rgba(10, 8, 20, 0.82)";
  ctx.fillRect(0, 150, CANVAS_W, 190);
  ctx.fillStyle = "#f2c230";
  ctx.font = "bold 46px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(WIN_BANNER, CANVAS_W / 2, 220);
  ctx.fillStyle = "#f5f0e1";
  ctx.font = "20px Georgia, serif";
  ctx.fillText(WIN_SUB, CANVAS_W / 2, 262);
  ctx.font = "16px Georgia, serif";
  ctx.fillStyle = "#c9b8a3";
  ctx.fillText(winStatsLine(state), CANVAS_W / 2, 300);
  ctx.textAlign = "left";
}

function drawTitle(ctx, state) {
  ctx.fillStyle = "rgba(10, 8, 24, 0.88)";
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#f2c230";
  ctx.font = "bold 54px Georgia, serif";
  ctx.fillText("THE LAST LIGHT", CANVAS_W / 2, 280);
  ctx.fillText("OF TANJUNG SENJA", CANVAS_W / 2, 344);
  ctx.fillStyle = "#f5f0e1";
  ctx.font = "20px Georgia, serif";
  ctx.fillText("A tiny point-and-click adventure", CANVAS_W / 2, 396);
  ctx.globalAlpha = 0.55 + Math.sin(state.tick / 18) * 0.4;
  ctx.fillStyle = "#f2c230";
  ctx.font = "bold 18px Georgia, serif";
  ctx.fillText("— CLICK TO BEGIN —", CANVAS_W / 2, 470);
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
}

export function drawScene(ctx, state) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  if (state.scene === "cliff") drawCliff(ctx, state);
  else if (state.scene === "cottage") drawCottage(ctx, state);
  else drawLamp(ctx, state);
  drawHotspotMarks(ctx, state);
  if (state.started) drawDialogue(ctx, state);
  drawInventory(ctx, state);
  if (state.won) drawWinBanner(ctx, state);
  if (!state.started) drawTitle(ctx, state);
}
