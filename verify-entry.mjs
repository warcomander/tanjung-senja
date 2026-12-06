// verify-entry.mjs — entry checks for THE LAST LIGHT OF TANJUNG SENJA.
// Runs main.ts twice and compares the outputs byte for byte, checks the
// dossier and screenshot caps, and scans game/ + main.ts for the banned
// patterns (unseeded randomness, clocks, network). 12 checks in all.
// Usage: node verify-entry.mjs  ->  "12 passed, 0 failed"
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdir, readFile, stat, rm, mkdir } from 'node:fs/promises';
import { join, dirname, extname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';

const here = dirname(fileURLToPath(import.meta.url));
const KIT = join(process.env.HOME || '', 'workspace/make-fun-news-image-20261126/kit-fresh/news-image-20261126-kit');
const VENDOR_REF = join(process.env.HOME || '', 'workspace/make-fun-best-game-kit/best-game-01-kit/starter/vendor/makefun-game.ts');
const VENDOR_SHA256 = 'dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129';

let passed = 0;
let failed = 0;
const failures = [];

async function check(name, fn) {
  try {
    await fn();
    passed += 1;
  } catch (err) {
    failed += 1;
    failures.push(name + ': ' + err.message);
  }
}

function eq(a, b, msg) {
  if (a !== b) throw new Error(msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')');
}

function ok(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function walk(dir, base) {
  const out = [];
  const entries = await readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p, base)));
    else out.push(relative(base, p));
  }
  return out.sort();
}

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

function runMain(outDir) {
  const r = spawnSync('node', ['main.ts'], {
    cwd: here,
    env: { ...process.env, MAKEFUN_OUTPUT_DIR: outDir },
    encoding: 'utf8',
  });
  if (r.status !== 0) throw new Error('node main.ts failed: ' + (r.stderr || r.stdout || 'no output'));
}

// JPEG size from the SOF marker (no decoder needed).
function jpegSize(buf) {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) throw new Error('not a JPEG');
  let off = 2;
  while (off < buf.length - 1) {
    if (buf[off] !== 0xff) throw new Error('bad JPEG marker at ' + off);
    const marker = buf[off + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      off += 2;
      continue;
    }
    const len = buf.readUInt16BE(off + 2);
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      return { height: buf.readUInt16BE(off + 5), width: buf.readUInt16BE(off + 7) };
    }
    off += 2 + len;
  }
  throw new Error('no SOF marker found');
}

const out1 = join(here, 'out1');
const out2 = join(here, 'out2');
await rm(out1, { recursive: true, force: true });
await rm(out2, { recursive: true, force: true });
await mkdir(out1, { recursive: true });
await mkdir(out2, { recursive: true });

// 1. main.ts runs twice and writes byte-identical output.
await check('main.ts runs twice, byte-identical', async () => {
  runMain(out1);
  runMain(out2);
  const files1 = await walk(out1, out1);
  const files2 = await walk(out2, out2);
  eq(JSON.stringify(files1), JSON.stringify(files2), 'same output file list');
  for (const f of files1) {
    const a = await readFile(join(out1, f));
    const b = await readFile(join(out2, f));
    ok(a.equals(b), 'identical bytes: ' + f);
  }
});

// 2. The dossier is within its 1.5 MiB cap.
await check('dossier within 1.5 MiB', async () => {
  const dossier = join(out1, 'dossier.json');
  ok(existsSync(dossier), 'dossier.json exists');
  const size = (await stat(dossier)).size;
  ok(size <= 1572864, 'dossier is ' + size + ' bytes');
  ok(size > 10000, 'dossier holds real content (' + size + ' bytes)');
});

// 3. No network, unseeded randomness, or clock reads in game/ or main.ts.
await check('no banned patterns in game/ or main.ts', async () => {
  const banned = ['Math.random', 'Date.now', 'fetch(', 'http', 'WebSocket', 'XMLHttpRequest'];
  const files = [...(await walk(join(here, 'game'), join(here, 'game'))).map((f) => join(here, 'game', f)), join(here, 'main.ts')];
  for (const f of files) {
    const text = await readFile(f, 'utf8');
    for (const pat of banned) {
      ok(text.indexOf(pat) === -1, pat + ' found in ' + relative(here, f));
    }
  }
});

// 4. Four screenshots, 1280x720 JPEG, each within 256 KiB.
await check('screenshots 1280x720, each within 256 KiB', async () => {
  const shots = JSON.parse(await readFile(join(here, 'shots.json'), 'utf8'));
  eq(shots.length, 4, '4 shots defined');
  for (const shot of shots) {
    const p = join(here, 'screenshots', shot.name);
    ok(existsSync(p), shot.name + ' exists');
    const buf = await readFile(p);
    ok(buf.length <= 262144, shot.name + ' is ' + buf.length + ' bytes');
    const size = jpegSize(buf);
    eq(size.width, 1280, shot.name + ' width');
    eq(size.height, 720, shot.name + ' height');
  }
});

// 5. Screenshots are real pictures, not blank frames.
await check('screenshots hold real content', async () => {
  for (const name of ['1-cover.jpg', '2-cottage.jpg', '3-lamp.jpg', '4-win.jpg']) {
    const size = (await stat(join(here, 'screenshots', name))).size;
    ok(size > 10000, name + ' is only ' + size + ' bytes');
  }
});

// 6. game/index.html exists, is small, and names nothing outside game/.
await check('game/index.html is self-contained', async () => {
  const p = join(here, 'game/index.html');
  const text = await readFile(p, 'utf8');
  ok((await stat(p)).size <= 1048576, 'index.html within 1 MiB');
  ok(text.indexOf('http') === -1, 'no external reference in index.html');
  ok(text.indexOf('./src/main.js') !== -1, 'index.html loads main.js');
});

// 7. LICENSE is byte-identical to the kit starter's.
await check('LICENSE byte-identical to the kit starter', async () => {
  const a = await readFile(join(here, 'LICENSE'));
  const b = await readFile(join(KIT, 'starter/LICENSE'));
  ok(a.equals(b), 'LICENSE differs from the kit starter');
});

// 8. vendor/makefun-game.ts is the kit's copy, unchanged.
await check('vendor/makefun-game.ts is the kit copy', async () => {
  const buf = await readFile(join(here, 'vendor/makefun-game.ts'));
  eq(sha256(buf), VENDOR_SHA256, 'vendor hash');
  const ref = await readFile(VENDOR_REF);
  ok(buf.equals(ref), 'vendor bytes match the kit starter');
});

// 9. README names the game and the repository.
await check('README describes the entry', async () => {
  const text = await readFile(join(here, 'README.md'), 'utf8');
  ok(text.indexOf('The Last Light of Tanjung Senja') !== -1, 'title in README');
  ok(text.indexOf('tanjung-senja') !== -1 || text.indexOf('warcomander') !== -1, 'repo named in README');
});

// 10. shots.json matches the screenshots on disk.
await check('shots.json matches screenshots/', async () => {
  const shots = JSON.parse(await readFile(join(here, 'shots.json'), 'utf8'));
  const names = shots.map((s) => s.name).sort();
  eq(JSON.stringify(names), JSON.stringify(['1-cover.jpg', '2-cottage.jpg', '3-lamp.jpg', '4-win.jpg']), 'shot names');
  for (const s of shots) ok(s.query.indexOf('?shot=') === 0, s.name + ' has a shot query');
});

// 11. main.ts hands the game in with the kit's buildDossier.
await check('main.ts uses buildDossier from the vendor library', async () => {
  const text = await readFile(join(here, 'main.ts'), 'utf8');
  ok(text.indexOf("from './vendor/makefun-game.ts'") !== -1, 'imports the vendor library');
  ok(text.indexOf('buildDossier') !== -1, 'calls buildDossier');
  ok(text.indexOf('MAKEFUN_OUTPUT_DIR') !== -1, 'respects the output directory');
});

// 12. game/ is within the file and byte caps.
await check('game/ within 993 files and 48 MiB', async () => {
  const files = await walk(join(here, 'game'), join(here, 'game'));
  ok(files.length <= 993, files.length + ' files');
  let bytes = 0;
  for (const f of files) bytes += (await stat(join(here, 'game', f))).size;
  ok(bytes <= 50331648, bytes + ' bytes');
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failures.length > 0) {
  for (const f of failures) console.log('FAIL: ' + f);
  process.exit(1);
}
