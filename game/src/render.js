// THE LAST LIGHT OF TANJUNG SENJA — canvas renderer.
// Canvas 2D only, no assets, no network. Animation phase is game.tick only,
// so a frozen tick gives a byte-stable screenshot.
import { HOTSPOTS, ITEMS, mulberry32 } from './logic.js';

export const W = 1280;
export const H = 720;

// Deterministic decoration, fixed once at module load from a seeded stream.
const decor = mulberry32(20261206);
const STARS = [];
for (let i = 0; i < 90; i++) {
  STARS.push({ x: decor() * 1280, y: decor() * 300, r: 0.6 + decor() * 1.4, p: decor() * 6.28 });
}
const GRASS = [];
for (let i = 0; i < 26; i++) {
  GRASS.push({ x: decor() * 1280, y: 478 + decor() * 66 });
}
const RAIN = [];
for (let i = 0; i < 26; i++) {
  RAIN.push({ x: 190 + decor() * 160, y: 190 + decor() * 130, l: 10 + decor() * 12 });
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

// Mira, the player character: teal dress, yellow sash, dark hair in a bun.
function drawMira(ctx, cx, feetY, tick) {
  const bob = Math.sin(tick * 0.05) * 2;
  const y = feetY + bob;
  // Shoes.
  ctx.fillStyle = '#3a2a1a';
  ellipse(ctx, cx - 9, y - 3, 9, 4);
  ctx.fill();
  ellipse(ctx, cx + 9, y - 3, 9, 4);
  ctx.fill();
  // Dress: teal trapezoid, shoulders to hem.
  ctx.fillStyle = '#2a9d8f';
  ctx.beginPath();
  ctx.moveTo(cx - 15, y - 78);
  ctx.lineTo(cx + 15, y - 78);
  ctx.lineTo(cx + 26, y - 8);
  ctx.lineTo(cx - 26, y - 8);
  ctx.closePath();
  ctx.fill();
  // Yellow sash.
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(cx - 17, y - 58, 34, 8);
  // Arms.
  ctx.strokeStyle = '#e8b98a';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 14, y - 72);
  ctx.lineTo(cx - 22, y - 44);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + 14, y - 72);
  ctx.lineTo(cx + 22, y - 44);
  ctx.stroke();
  // Head.
  ctx.fillStyle = '#e8b98a';
  circle(ctx, cx, y - 94, 15);
  ctx.fill();
  // Hair: dark cap plus a bun on top.
  ctx.fillStyle = '#2a1a12';
  ctx.beginPath();
  ctx.arc(cx, y - 97, 15, Math.PI, 0);
  ctx.fill();
  circle(ctx, cx, y - 110, 7);
  ctx.fill();
  // Eyes and a small smile.
  ctx.fillStyle = '#241a12';
  circle(ctx, cx - 5, y - 95, 1.8);
  ctx.fill();
  circle(ctx, cx + 5, y - 95, 1.8);
  ctx.fill();
  ctx.strokeStyle = '#241a12';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, y - 89, 4, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

// Vector icons for the four inventory items, drawn at (cx, cy), size s.
export function drawItemIcon(ctx, itemId, cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineWidth = Math.max(2, s * 0.06);
  if (itemId === 'brassKey') {
    ctx.strokeStyle = '#f2c14e';
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.arc(-s * 0.28, 0, s * 0.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.1, 0);
    ctx.lineTo(s * 0.42, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.3, 0);
    ctx.lineTo(s * 0.3, s * 0.18);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.42, 0);
    ctx.lineTo(s * 0.42, s * 0.18);
    ctx.stroke();
  } else if (itemId === 'oilCan') {
    ctx.fillStyle = '#3f8f4f';
    rr(ctx, -s * 0.32, -s * 0.12, s * 0.5, s * 0.42, s * 0.06);
    ctx.fill();
    ctx.strokeStyle = '#2a6a38';
    ctx.beginPath();
    ctx.moveTo(s * 0.18, -s * 0.05);
    ctx.lineTo(s * 0.44, -s * 0.34);
    ctx.stroke();
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(-s * 0.2, -s * 0.3, s * 0.22, s * 0.18);
  } else if (itemId === 'matches') {
    ctx.fillStyle = '#c0392b';
    rr(ctx, -s * 0.3, -s * 0.08, s * 0.6, s * 0.34, s * 0.04);
    ctx.fill();
    ctx.strokeStyle = '#f5ead0';
    ctx.beginPath();
    ctx.moveTo(-s * 0.18, -s * 0.08);
    ctx.lineTo(-s * 0.18, -s * 0.3);
    ctx.moveTo(0, -s * 0.08);
    ctx.lineTo(0, -s * 0.3);
    ctx.moveTo(s * 0.18, -s * 0.08);
    ctx.lineTo(s * 0.18, -s * 0.3);
    ctx.stroke();
    ctx.fillStyle = '#f2c14e';
    circle(ctx, -s * 0.18, -s * 0.32, s * 0.05);
    ctx.fill();
    circle(ctx, 0, -s * 0.32, s * 0.05);
    ctx.fill();
    circle(ctx, s * 0.18, -s * 0.32, s * 0.05);
    ctx.fill();
  } else if (itemId === 'lensCloth') {
    ctx.fillStyle = '#8fa3b8';
    rr(ctx, -s * 0.32, -s * 0.2, s * 0.64, s * 0.4, s * 0.06);
    ctx.fill();
    ctx.strokeStyle = '#5f7488';
    ctx.beginPath();
    ctx.moveTo(-s * 0.32, -s * 0.06);
    ctx.lineTo(s * 0.32, -s * 0.06);
    ctx.moveTo(-s * 0.32, s * 0.08);
    ctx.lineTo(s * 0.32, s * 0.08);
    ctx.stroke();
    ctx.fillStyle = '#c7d3de';
    rr(ctx, -s * 0.32, -s * 0.2, s * 0.64, s * 0.1, s * 0.05);
    ctx.fill();
  }
  ctx.restore();
}

// --- Scene: the cliff at dusk -------------------------------------------
function drawCliff(ctx, game) {
  const tick = game.tick;
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, 340);
  sky.addColorStop(0, '#241640');
  sky.addColorStop(0.45, '#4a2350');
  sky.addColorStop(0.8, '#8a3a56');
  sky.addColorStop(1, '#e8703f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 340);
  // Stars, twinkling with the tick.
  for (let i = 0; i < STARS.length; i++) {
    const st = STARS[i];
    const a = 0.35 + 0.6 * Math.abs(Math.sin(tick * 0.03 + st.p));
    ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
    circle(ctx, st.x, st.y, st.r);
    ctx.fill();
  }
  // Slow clouds.
  ctx.fillStyle = 'rgba(58,35,80,0.85)';
  ellipse(ctx, 240, 90, 150, 26);
  ctx.fill();
  ellipse(ctx, 560, 150, 190, 30);
  ctx.fill();
  ellipse(ctx, 950, 80, 170, 28);
  ctx.fill();
  ellipse(ctx, 1150, 210, 160, 26);
  ctx.fill();
  // Low sun, glowing behind the lighthouse.
  const glow = ctx.createRadialGradient(1010, 315, 10, 1010, 315, 130);
  glow.addColorStop(0, 'rgba(255,217,138,0.9)');
  glow.addColorStop(1, 'rgba(255,217,138,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(860, 165, 300, 300);
  ctx.fillStyle = '#ffd98a';
  circle(ctx, 1010, 315, 42);
  ctx.fill();
  // Sea with three rows of wave lines.
  const sea = ctx.createLinearGradient(0, 340, 0, 470);
  sea.addColorStop(0, '#1d3f5e');
  sea.addColorStop(1, '#16324a');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 340, 1280, 130);
  for (let row = 0; row < 3; row++) {
    const y = 362 + row * 36;
    ctx.strokeStyle = row === 1 ? 'rgba(255,220,150,0.28)' : 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= 1280; x += 16) {
      const yy = y + Math.sin(x * 0.02 + tick * 0.06 + row * 2.1) * 4;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // Cliff ground.
  ctx.fillStyle = '#3a2a22';
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.lineTo(1280, 470);
  ctx.lineTo(1280, 556);
  ctx.lineTo(0, 556);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2e2019';
  for (let i = 0; i < 8; i++) {
    ellipse(ctx, 90 + i * 170, 520 + (i % 3) * 12, 46, 10);
    ctx.fill();
  }
  // Grass tufts.
  ctx.strokeStyle = '#7a8f5a';
  ctx.lineWidth = 2;
  for (const g of GRASS) {
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x - 4, g.y - 12);
    ctx.moveTo(g.x + 3, g.y);
    ctx.lineTo(g.x + 7, g.y - 11);
    ctx.stroke();
  }
  // Cottage silhouette, far left, windows lit.
  ctx.fillStyle = '#241a2e';
  ctx.fillRect(24, 452, 128, 104);
  ctx.beginPath();
  ctx.moveTo(12, 452);
  ctx.lineTo(88, 404);
  ctx.lineTo(164, 452);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(44, 486, 22, 26);
  ctx.fillRect(110, 486, 22, 26);
  // The lighthouse: white tower, red bands, gallery and roof.
  ctx.fillStyle = '#f2ead8';
  ctx.beginPath();
  ctx.moveTo(572, 556);
  ctx.lineTo(588, 262);
  ctx.lineTo(700, 262);
  ctx.lineTo(716, 556);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(582, 330, 124, 52);
  ctx.fillRect(578, 448, 132, 52);
  // Gallery and roof.
  ctx.fillStyle = '#2a2a3a';
  ctx.fillRect(576, 226, 136, 36);
  ctx.fillStyle = '#8a2a20';
  ctx.beginPath();
  ctx.moveTo(570, 226);
  ctx.lineTo(644, 188);
  ctx.lineTo(718, 226);
  ctx.closePath();
  ctx.fill();
  // Door at the tower base.
  ctx.fillStyle = '#5a3a28';
  rr(ctx, 596, 478, 52, 78, 8);
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  circle(ctx, 638, 518, 4);
  ctx.fill();
  // The brass key on its nail, until Mira takes it.
  if (game.inventory.indexOf('brassKey') === -1) {
    ctx.fillStyle = '#8a6a3a';
    circle(ctx, 691, 276, 4);
    ctx.fill();
    drawItemIcon(ctx, 'brassKey', 691, 302, 40);
  } else {
    ctx.fillStyle = '#8a6a3a';
    circle(ctx, 691, 276, 4);
    ctx.fill();
  }
  // Brass telescope on its tripod.
  ctx.strokeStyle = '#6a4a28';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(222, 470);
  ctx.lineTo(212, 530);
  ctx.moveTo(222, 470);
  ctx.lineTo(232, 530);
  ctx.moveTo(222, 470);
  ctx.lineTo(222, 530);
  ctx.stroke();
  ctx.strokeStyle = '#d8a84a';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(178, 452);
  ctx.lineTo(266, 428);
  ctx.stroke();
  // Seagull on his post.
  ctx.fillStyle = '#6a4a28';
  ctx.fillRect(926, 386, 12, 84);
  const flap = Math.sin(tick * 0.08) * 3;
  ctx.fillStyle = '#f5f5f0';
  ellipse(ctx, 932, 362, 34, 20);
  ctx.fill();
  circle(ctx, 960, 346, 13);
  ctx.fill();
  ctx.fillStyle = '#f28c28';
  ctx.beginPath();
  ctx.moveTo(970, 344);
  ctx.lineTo(986, 349);
  ctx.lineTo(970, 353);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2a2a2a';
  circle(ctx, 963, 343, 2.5);
  ctx.fill();
  ctx.strokeStyle = '#f5f5f0';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(906, 366);
  ctx.lineTo(884, 356 + flap);
  ctx.stroke();
  ctx.strokeStyle = '#c98a2a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(926, 382);
  ctx.lineTo(926, 398);
  ctx.moveTo(938, 382);
  ctx.lineTo(938, 398);
  ctx.stroke();
  // A grumpy crab.
  ctx.fillStyle = '#d84a2a';
  ellipse(ctx, 1075, 524, 30, 16);
  ctx.fill();
  circle(ctx, 1052, 514, 10);
  ctx.fill();
  circle(ctx, 1098, 514, 10);
  ctx.fill();
  ctx.fillStyle = '#241a12';
  circle(ctx, 1062, 516, 2.5);
  ctx.fill();
  circle(ctx, 1088, 516, 2.5);
  ctx.fill();
  ctx.strokeStyle = '#d84a2a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(1050, 532);
  ctx.lineTo(1036, 544);
  ctx.moveTo(1070, 534);
  ctx.lineTo(1062, 548);
  ctx.moveTo(1080, 534);
  ctx.lineTo(1090, 548);
  ctx.moveTo(1100, 532);
  ctx.lineTo(1114, 544);
  ctx.stroke();
  // Driftwood.
  ctx.strokeStyle = '#8a6a4a';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(310, 528);
  ctx.quadraticCurveTo(365, 512, 420, 528);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(350, 520);
  ctx.lineTo(340, 496);
  ctx.moveTo(390, 518);
  ctx.lineTo(402, 494);
  ctx.stroke();
  // The boat on the horizon, bobbing on the swell.
  const bobY = Math.sin(tick * 0.05) * 2;
  ctx.fillStyle = '#7a4a28';
  ctx.beginPath();
  ctx.moveTo(96, 244 + bobY);
  ctx.lineTo(274, 244 + bobY);
  ctx.lineTo(258, 262 + bobY);
  ctx.lineTo(112, 262 + bobY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f5ead0';
  ctx.beginPath();
  ctx.moveTo(180, 240 + bobY);
  ctx.lineTo(180, 196 + bobY);
  ctx.lineTo(232, 240 + bobY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3a2a1a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(180, 196 + bobY);
  ctx.lineTo(180, 240 + bobY);
  ctx.stroke();
  // Mira, standing by the lighthouse.
  drawMira(ctx, 470, 556, tick);
}

// --- Scene: the keeper's cottage ----------------------------------------
function drawCottage(ctx, game) {
  const tick = game.tick;
  // Warm wooden walls.
  const wall = ctx.createLinearGradient(0, 0, 0, 470);
  wall.addColorStop(0, '#6b4a2f');
  wall.addColorStop(1, '#4a2f1e');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 1280, 470);
  // Wooden floor.
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(0, 470, 1280, 86);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  for (let y = 486; y < 556; y += 18) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1280, y);
    ctx.stroke();
  }
  // Warm pool of light from the hanging lantern.
  const pool = ctx.createRadialGradient(420, 120, 10, 420, 120, 330);
  pool.addColorStop(0, 'rgba(255,200,110,0.30)');
  pool.addColorStop(1, 'rgba(255,200,110,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(60, 0, 720, 470);
  // Hanging lantern.
  ctx.strokeStyle = '#2a1a12';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(420, 0);
  ctx.lineTo(420, 62);
  ctx.stroke();
  const flick = 0.85 + 0.15 * Math.sin(tick * 0.11);
  const lampGlow = ctx.createRadialGradient(420, 92, 4, 420, 92, 90);
  lampGlow.addColorStop(0, 'rgba(255,217,138,' + (0.55 * flick).toFixed(3) + ')');
  lampGlow.addColorStop(1, 'rgba(255,217,138,0)');
  ctx.fillStyle = lampGlow;
  ctx.fillRect(320, 0, 200, 200);
  ctx.fillStyle = '#ffd98a';
  rr(ctx, 398, 62, 44, 58, 8);
  ctx.fill();
  ctx.strokeStyle = '#6a4a28';
  ctx.lineWidth = 3;
  rr(ctx, 398, 62, 44, 58, 8);
  ctx.stroke();
  // Dusk window with the low sun.
  ctx.fillStyle = '#2a2a3a';
  ctx.fillRect(596, 82, 198, 192);
  const win = ctx.createLinearGradient(0, 92, 0, 264);
  win.addColorStop(0, '#3a2a6a');
  win.addColorStop(0.6, '#c85a3a');
  win.addColorStop(1, '#e8703f');
  ctx.fillStyle = win;
  ctx.fillRect(606, 92, 178, 172);
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(695, 210, 34, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#1d3f5e';
  ctx.fillRect(606, 226, 178, 38);
  ctx.strokeStyle = '#2a2a3a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(695, 92);
  ctx.lineTo(695, 264);
  ctx.moveTo(606, 178);
  ctx.lineTo(784, 178);
  ctx.stroke();
  // Portrait of the old keeper.
  ctx.fillStyle = '#c9a227';
  ctx.fillRect(104, 144, 132, 162);
  ctx.fillStyle = '#3a2a4a';
  ctx.fillRect(114, 154, 112, 142);
  ctx.fillStyle = '#e8b98a';
  circle(ctx, 170, 210, 26);
  ctx.fill();
  ctx.fillStyle = '#f5f5f0';
  ctx.beginPath();
  ctx.arc(170, 192, 26, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#2a2a3a';
  ctx.fillRect(134, 252, 72, 44);
  ctx.fillStyle = '#241a12';
  circle(ctx, 161, 208, 2.5);
  ctx.fill();
  circle(ctx, 179, 208, 2.5);
  ctx.fill();
  // Desk with the locked drawer.
  ctx.fillStyle = '#8a5a32';
  ctx.fillRect(200, 400, 250, 18);
  ctx.fillRect(216, 418, 14, 90);
  ctx.fillRect(420, 418, 14, 90);
  ctx.fillStyle = '#a86a3e';
  const drawerY = game.drawerOpen ? 448 : 430;
  ctx.fillRect(250, drawerY, 150, 52);
  ctx.strokeStyle = '#5a3a20';
  ctx.lineWidth = 2;
  ctx.strokeRect(250, drawerY, 150, 52);
  ctx.fillStyle = '#2a1a12';
  circle(ctx, 325, drawerY + 26, 5);
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  circle(ctx, 325, drawerY + 26, 2);
  ctx.fill();
  if (game.drawerOpen) {
    ctx.fillStyle = '#1a1210';
    ctx.fillRect(250, 430, 150, 16);
    if (game.inventory.indexOf('matches') === -1) {
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(300, 452, 50, 22);
    }
  }
  // Shelf with the oil can and the green jar.
  ctx.fillStyle = '#8a5a32';
  ctx.fillRect(640, 356, 170, 12);
  ctx.fillStyle = '#3f8f4f';
  rr(ctx, 742, 300, 44, 56, 6);
  ctx.fill();
  ctx.fillStyle = '#f5ead0';
  ctx.fillRect(748, 318, 32, 22);
  ctx.fillStyle = '#2a2a2a';
  ctx.font = 'bold 6px Georgia';
  ctx.textAlign = 'center';
  ctx.fillText('DO NOT', 764, 327);
  ctx.fillText('DRINK', 764, 335);
  if (game.inventory.indexOf('oilCan') === -1) {
    drawItemIcon(ctx, 'oilCan', 700, 330, 52);
  }
  // Table with the lens cloth.
  ctx.fillStyle = '#8a5a32';
  ctx.fillRect(900, 446, 180, 14);
  ctx.fillRect(914, 460, 12, 80);
  ctx.fillRect(1054, 460, 12, 80);
  if (game.inventory.indexOf('lensCloth') === -1) {
    drawItemIcon(ctx, 'lensCloth', 990, 436, 56);
  }
  // Old radio with its grille and antenna.
  ctx.fillStyle = '#7a4a28';
  rr(ctx, 1040, 250, 112, 100, 8);
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  circle(ctx, 1072, 286, 16);
  ctx.fill();
  ctx.strokeStyle = '#4a2f1e';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(1104, 272 + i * 10);
    ctx.lineTo(1140, 272 + i * 10);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(1136, 252);
  ctx.lineTo(1158, 210);
  ctx.stroke();
  // Cold stove with its kettle.
  ctx.fillStyle = '#3a3a44';
  rr(ctx, 800, 470, 130, 72, 6);
  ctx.fill();
  ctx.strokeStyle = '#22222a';
  ctx.lineWidth = 2;
  ctx.strokeRect(820, 490, 90, 34);
  ctx.fillStyle = '#b8c4cc';
  ctx.beginPath();
  ctx.moveTo(846, 470);
  ctx.lineTo(846, 448);
  ctx.lineTo(884, 448);
  ctx.lineTo(884, 470);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(884, 452);
  ctx.lineTo(902, 442);
  ctx.stroke();
  // Miso the cat, asleep on her rug.
  ctx.fillStyle = '#5a3a6a';
  ellipse(ctx, 535, 522, 120, 22);
  ctx.fill();
  ctx.fillStyle = '#e8823a';
  ellipse(ctx, 535, 500, 52, 22);
  ctx.fill();
  circle(ctx, 582, 488, 16);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(570, 476);
  ctx.lineTo(574, 462);
  ctx.lineTo(582, 474);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(590, 476);
  ctx.lineTo(596, 462);
  ctx.lineTo(600, 476);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#c85a1e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(488, 506);
  ctx.quadraticCurveTo(462, 490, 478, 472);
  ctx.stroke();
  ctx.strokeStyle = '#b84a14';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(516 + i * 12, 488);
    ctx.lineTo(516 + i * 12, 512);
    ctx.stroke();
  }
  // Mira, visiting the cottage.
  drawMira(ctx, 700, 556, tick);
}

// --- Scene: the lamp room -----------------------------------------------
function drawLampRoom(ctx, game) {
  const tick = game.tick;
  // Dark surround, then the round room itself.
  ctx.fillStyle = '#141a24';
  ctx.fillRect(0, 0, 1280, 636);
  ctx.fillStyle = '#1c2632';
  ellipse(ctx, 640, 310, 600, 300);
  ctx.fill();
  const room = ctx.createLinearGradient(0, 20, 0, 600);
  room.addColorStop(0, '#33465e');
  room.addColorStop(1, '#22303f');
  ctx.fillStyle = room;
  ellipse(ctx, 640, 310, 580, 285);
  ctx.fill();
  // Floor shadow at the bottom of the room.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(640, 540, 520, 60, 0, 0, Math.PI);
  ctx.fill();
  // Storm window: rain, lightning, the little boat.
  ctx.fillStyle = '#4a5a6a';
  ctx.fillRect(176, 176, 188, 168);
  ctx.fillStyle = '#2a2a4a';
  ctx.fillRect(186, 186, 168, 148);
  ctx.fillStyle = '#4a3a6a';
  ellipse(ctx, 270, 220, 80, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,220,255,0.7)';
  ctx.lineWidth = 2;
  for (const drop of RAIN) {
    const fall = (tick * 3 + drop.y) % 140;
    const y = 186 + fall;
    ctx.beginPath();
    ctx.moveTo(drop.x, y);
    ctx.lineTo(drop.x - 4, y + drop.l);
    ctx.stroke();
  }
  if (tick % 120 < 60) {
    ctx.strokeStyle = '#ffe14e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(300, 190);
    ctx.lineTo(290, 224);
    ctx.lineTo(302, 224);
    ctx.lineTo(288, 258);
    ctx.stroke();
  }
  ctx.fillStyle = '#1d3f5e';
  ctx.fillRect(186, 296, 168, 38);
  ctx.fillStyle = '#7a4a28';
  ctx.beginPath();
  ctx.moveTo(248, 318);
  ctx.lineTo(292, 318);
  ctx.lineTo(284, 330);
  ctx.lineTo(256, 330);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f5ead0';
  ctx.beginPath();
  ctx.moveTo(270, 316);
  ctx.lineTo(270, 296);
  ctx.lineTo(288, 316);
  ctx.closePath();
  ctx.fill();
  // The great lamp on its pedestal, with the Fresnel lens above it.
  const lit = game.lampLit;
  const clean = game.lensClean;
  // Fresnel arcs: bright silver when clean, dim grey when dirty.
  ctx.lineWidth = 5;
  for (let r = 42; r <= 122; r += 16) {
    ctx.strokeStyle = clean ? 'rgba(232,242,255,0.95)' : 'rgba(106,118,134,0.7)';
    ctx.beginPath();
    ctx.arc(645, 200, r, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
  }
  // Warm glow once the lamp burns.
  if (lit) {
    const flick = 0.8 + 0.2 * Math.sin(tick * 0.3);
    const g = ctx.createRadialGradient(645, 380, 10, 645, 380, 260);
    g.addColorStop(0, 'rgba(255,214,120,' + (0.5 * flick).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = g;
    ctx.fillRect(360, 100, 570, 540);
  }
  // Pedestal.
  ctx.fillStyle = '#c9a227';
  ctx.beginPath();
  ctx.moveTo(586, 440);
  ctx.lineTo(704, 440);
  ctx.lineTo(724, 478);
  ctx.lineTo(566, 478);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5a3a28';
  ctx.fillRect(596, 478, 98, 78);
  // Glass chimney with oil level and flame.
  ctx.fillStyle = 'rgba(200,220,235,0.35)';
  rr(ctx, 617, 330, 56, 104, 12);
  ctx.fill();
  ctx.strokeStyle = '#8fa3b8';
  ctx.lineWidth = 3;
  rr(ctx, 617, 330, 56, 104, 12);
  ctx.stroke();
  if (game.lampOiled) {
    ctx.fillStyle = '#d8a03a';
    rr(ctx, 621, 396, 48, 34, 8);
    ctx.fill();
  }
  ctx.fillStyle = '#2a2a2a';
  ctx.fillRect(641, 388, 8, 16);
  if (lit) {
    const fl = 1 + 0.12 * Math.sin(tick * 0.4);
    ctx.fillStyle = '#ff9a2a';
    ctx.beginPath();
    ctx.ellipse(645, 366, 9 * fl, 18 * fl, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe14e';
    ctx.beginPath();
    ctx.ellipse(645, 372, 5 * fl, 10 * fl, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The beam: a dim cone at the ceiling until aimed, a sweep out the
  // window once the crank has done its work.
  if (lit && clean && !game.won) {
    ctx.fillStyle = 'rgba(255,240,180,0.10)';
    ctx.beginPath();
    ctx.moveTo(620, 200);
    ctx.lineTo(670, 200);
    ctx.lineTo(740, 20);
    ctx.lineTo(550, 20);
    ctx.closePath();
    ctx.fill();
  }
  if (game.won) {
    // A wide, bright cone out of the storm window, with a hot core, so
    // the beam still reads where the win banner covers the lamp.
    const sweep = Math.sin(tick * 0.04) * 14;
    const beam = ctx.createLinearGradient(645, 220, 160, 280 + sweep);
    beam.addColorStop(0, 'rgba(255,246,200,0.75)');
    beam.addColorStop(0.7, 'rgba(255,240,170,0.28)');
    beam.addColorStop(1, 'rgba(255,240,170,0.10)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(625, 195);
    ctx.lineTo(668, 238);
    ctx.lineTo(165, 395 + sweep);
    ctx.lineTo(165, 155 + sweep);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,250,220,0.5)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(645, 216);
    ctx.lineTo(170, 275 + sweep);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,230,150,0.10)';
    ctx.fillRect(0, 0, 1280, 636);
  }
  // Lens crank.
  const angle = game.won ? tick * 0.05 : -0.6;
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 8;
  circle(ctx, 985, 435, 42);
  ctx.stroke();
  ctx.fillStyle = '#c9a227';
  circle(ctx, 985, 435, 8);
  ctx.fill();
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(985, 435);
  ctx.lineTo(985 + Math.cos(angle) * 42, 435 + Math.sin(angle) * 42);
  ctx.stroke();
  ctx.fillStyle = '#f2c14e';
  circle(ctx, 985 + Math.cos(angle) * 42, 435 + Math.sin(angle) * 42, 9);
  ctx.fill();
  // Keeper's logbook.
  ctx.fillStyle = '#f5ead0';
  rr(ctx, 1030, 450, 130, 80, 4);
  ctx.fill();
  ctx.strokeStyle = '#8a6a4a';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(1042, 472 + i * 14);
    ctx.lineTo(1148, 472 + i * 14);
    ctx.stroke();
  }
  // Mira, climbing to the lamp room.
  drawMira(ctx, 460, 556, tick);
}

// --- UI: dots, hover, arrows, dialogue, inventory, banner, title --------
function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  if (lines.length > 2) {
    const cut = lines.slice(0, 2);
    cut[1] = cut[1].replace(/\.?$/, '…');
    return cut;
  }
  return lines;
}

function drawTravelArrows(ctx) {
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 13px Georgia';
  ctx.textAlign = 'center';
  // Left-pointing gold arrow with a label above it.
  function leftArrow(cx, cy, label) {
    ctx.beginPath();
    ctx.moveTo(cx - 26, cy);
    ctx.lineTo(cx + 4, cy - 16);
    ctx.lineTo(cx + 4, cy - 7);
    ctx.lineTo(cx + 26, cy - 7);
    ctx.lineTo(cx + 26, cy + 7);
    ctx.lineTo(cx + 4, cy + 7);
    ctx.lineTo(cx + 4, cy + 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillText(label, cx, cy - 26);
  }
  return leftArrow;
}

function drawHotspots(ctx, game, hoverId) {
  const tick = game.tick;
  const leftArrow = drawTravelArrows(ctx);
  for (let i = 0; i < HOTSPOTS.length; i++) {
    const hs = HOTSPOTS[i];
    if (hs.scene !== game.scene) continue;
    // Travel arrows get a drawn arrow; everything gets a pulsing dot.
    if (hs.id === 'toCottage') leftArrow(65, 360, 'COTTAGE');
    if (hs.id === 'toCliff') leftArrow(65, 360, 'CLIFF');
    if (hs.id === 'stairsDown') {
      ctx.fillStyle = '#f2c14e';
      ctx.font = 'bold 13px Georgia';
      ctx.textAlign = 'center';
      ctx.fillText('DOWN', 70, 404);
      ctx.beginPath();
      ctx.moveTo(44, 470);
      ctx.lineTo(74, 444);
      ctx.lineTo(74, 453);
      ctx.lineTo(96, 453);
      ctx.lineTo(96, 467);
      ctx.lineTo(74, 467);
      ctx.lineTo(74, 476);
      ctx.closePath();
      ctx.fill();
    }
    // Pulsing gold dot so the hotspot looks usable at any size.
    const cx = hs.x + hs.w / 2;
    const cy = hs.y + hs.h / 2;
    const pulse = 0.55 + 0.45 * Math.sin(tick * 0.08 + i * 1.3);
    ctx.strokeStyle = 'rgba(242,193,78,' + (0.55 * pulse).toFixed(3) + ')';
    ctx.lineWidth = 2;
    circle(ctx, cx, cy, 10);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,215,106,0.95)';
    circle(ctx, cx, cy, 5);
    ctx.fill();
    // Frozen hover: gold outline plus the label tooltip.
    if (hoverId === hs.id) {
      ctx.strokeStyle = 'rgba(242,193,78,' + (0.7 + 0.3 * Math.sin(tick * 0.1)).toFixed(3) + ')';
      ctx.lineWidth = 3;
      rr(ctx, hs.x - 3, hs.y - 3, hs.w + 6, hs.h + 6, 10);
      ctx.stroke();
      ctx.font = 'bold 14px Georgia';
      const tw = ctx.measureText(hs.label).width + 24;
      const tx = Math.max(8, Math.min(1280 - tw - 8, cx - tw / 2));
      const ty = Math.max(8, hs.y - 32);
      ctx.fillStyle = 'rgba(18,10,36,0.95)';
      rr(ctx, tx, ty, tw, 24, 12);
      ctx.fill();
      ctx.fillStyle = '#f2c14e';
      ctx.textAlign = 'center';
      ctx.fillText(hs.label, tx + tw / 2, ty + 17);
    }
  }
}

function drawDialogue(ctx, game) {
  ctx.fillStyle = 'rgba(18,10,36,0.94)';
  rr(ctx, 24, 556, 1232, 68, 14);
  ctx.fill();
  ctx.strokeStyle = '#6a4a8a';
  ctx.lineWidth = 1;
  rr(ctx, 24, 556, 1232, 68, 14);
  ctx.stroke();
  const d = game.dialogue || { speaker: 'MIRA', text: '' };
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 15px Georgia';
  ctx.fillText(d.speaker, 44, 580);
  ctx.fillStyle = '#f5ead0';
  ctx.font = '16px Georgia';
  const lines = wrapText(ctx, d.text, 1192);
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], 44, 604 + i * 20);
  }
}

function drawInventory(ctx, game, muted) {
  ctx.fillStyle = '#171226';
  ctx.fillRect(0, 636, 1280, 84);
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 14px Georgia';
  ctx.textAlign = 'left';
  ctx.fillText('INVENTORY', 20, 680);
  for (let i = 0; i < 4; i++) {
    const x = 120 + i * 104;
    const y = 652;
    const itemId = game.inventory[i];
    ctx.fillStyle = '#241a3e';
    rr(ctx, x, y, 92, 64, 10);
    ctx.fill();
    if (itemId) {
      ctx.strokeStyle = game.selected === itemId ? '#f2c14e' : '#6a4a8a';
      ctx.lineWidth = game.selected === itemId ? 3 : 1;
    } else {
      ctx.strokeStyle = '#5a4a7a';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1;
    }
    rr(ctx, x, y, 92, 64, 10);
    ctx.stroke();
    ctx.setLineDash([]);
    if (itemId) {
      drawItemIcon(ctx, itemId, x + 46, y + 26, 40);
      ctx.fillStyle = '#e8dcc0';
      ctx.font = '11px Georgia';
      ctx.textAlign = 'center';
      ctx.fillText(ITEMS[itemId].name, x + 46, y + 56);
    }
  }
  // HINT button (vector bulb) and SOUND button (vector speaker).
  ctx.fillStyle = '#2a2140';
  rr(ctx, 1030, 652, 112, 64, 10);
  ctx.fill();
  ctx.strokeStyle = '#4a3a6a';
  ctx.lineWidth = 1;
  rr(ctx, 1030, 652, 112, 64, 10);
  ctx.stroke();
  ctx.fillStyle = '#f2c14e';
  circle(ctx, 1058, 676, 8);
  ctx.fill();
  ctx.fillRect(1054, 684, 8, 5);
  ctx.font = 'bold 14px Georgia';
  ctx.textAlign = 'left';
  ctx.fillText('HINT', 1074, 685);
  ctx.fillStyle = '#2a2140';
  rr(ctx, 1156, 652, 104, 64, 10);
  ctx.fill();
  ctx.strokeStyle = '#4a3a6a';
  rr(ctx, 1156, 652, 104, 64, 10);
  ctx.stroke();
  ctx.fillStyle = '#c9b8e8';
  ctx.beginPath();
  ctx.moveTo(1176, 670);
  ctx.lineTo(1176, 694);
  ctx.lineTo(1186, 688);
  ctx.lineTo(1186, 676);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1186, 674);
  ctx.lineTo(1194, 682);
  ctx.lineTo(1186, 690);
  ctx.closePath();
  ctx.fill();
  if (muted) {
    ctx.strokeStyle = '#c9b8e8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(1172, 668);
    ctx.lineTo(1198, 696);
    ctx.stroke();
  }
  ctx.font = 'bold 14px Georgia';
  ctx.fillText(muted ? 'MUTED' : 'SOUND', 1200, 685);
}

function drawWinBanner(ctx, game) {
  ctx.fillStyle = 'rgba(18,10,36,0.96)';
  rr(ctx, 260, 150, 760, 150, 16);
  ctx.fill();
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 3;
  rr(ctx, 260, 150, 760, 150, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 44px Georgia';
  ctx.fillText('THE LIGHT IS LIT!', 640, 212);
  ctx.fillStyle = '#f5ead0';
  ctx.font = 'italic 20px Georgia';
  ctx.fillText('The Cahaya Bahari sees the beam — she turns for home.', 640, 246);
  ctx.fillStyle = '#c9a7ff';
  ctx.font = '16px Georgia';
  ctx.fillText(
    'Solved in ' + game.clicks + ' clicks · ' + game.hints + ' hint' + (game.hints === 1 ? '' : 's') + ' · Thank you for playing!',
    640,
    276,
  );
}

function drawTitle(ctx, game) {
  const tick = game.tick;
  ctx.fillStyle = 'rgba(10,6,24,0.88)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 64px Georgia';
  ctx.fillText('THE LAST LIGHT', 640, 280);
  ctx.font = 'bold 48px Georgia';
  ctx.fillText('OF TANJUNG SENJA', 640, 340);
  ctx.fillStyle = '#e8dcc0';
  ctx.font = '20px Georgia';
  ctx.fillText('A tiny point-and-click adventure', 640, 392);
  ctx.fillStyle = 'rgba(242,193,78,' + (0.5 + 0.5 * Math.sin(tick * 0.08)).toFixed(3) + ')';
  ctx.font = 'bold 18px Georgia';
  ctx.fillText('— CLICK TO BEGIN —', 640, 462);
}

// The whole frame: scene, character, hotspots, banner, dialogue, inventory.
export function render(ctx, game, opts) {
  const o = opts || {};
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#141a24';
  ctx.fillRect(0, 0, W, H);
  if (game.scene === 'cliff') drawCliff(ctx, game);
  else if (game.scene === 'cottage') drawCottage(ctx, game);
  else drawLampRoom(ctx, game);
  drawHotspots(ctx, game, o.hover || null);
  if (game.won) drawWinBanner(ctx, game);
  drawDialogue(ctx, game);
  drawInventory(ctx, game, !!o.muted);
  if (o.title) drawTitle(ctx, game);
}
