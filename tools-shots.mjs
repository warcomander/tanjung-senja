// tools-shots.mjs — screenshot the game in headless Chromium over CDP.
// Serves game/ on a scratch port, opens each ?shot= preset from shots.json,
// waits for window.__shotReady, and captures a 1280x720 JPEG (quality 82)
// into screenshots/. No browser automation library: plain node:http plus
// the built-in WebSocket client talking to Chromium's DevTools protocol.
// Usage: node tools-shots.mjs  ->  "4/4 ready, 0 errors"
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';

const here = dirname(fileURLToPath(import.meta.url));
const GAME_DIR = join(here, 'game');
const SHOTS_DIR = join(here, 'screenshots');
const SHOTS_JSON = join(here, 'shots.json');

const CHROMIUM_CANDIDATES = [
  join(process.env.HOME || '', '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome'),
  join(process.env.HOME || '', '.cache/ms-playwright/chromium_headless_shell-1255/chrome-linux64/headless_shell'),
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
];

function findChromium() {
  for (const p of CHROMIUM_CANDIDATES) {
    if (p && existsSync(p)) return p;
  }
  return null;
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

function serveGame() {
  return new Promise((resolve) => {
    const server = createServer(async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        let path = decodeURIComponent(url.pathname);
        if (path === '/') path = '/index.html';
        const file = join(GAME_DIR, path);
        if (!file.startsWith(GAME_DIR)) {
          res.writeHead(403);
          res.end();
          return;
        }
        const data = await readFile(file);
        res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
        res.end(data);
      } catch (err) {
        res.writeHead(404);
        res.end('not found');
      }
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

// Minimal DevTools client over the built-in WebSocket.
class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
    this.ws.onmessage = (msg) => {
      const data = JSON.parse(msg.data);
      if (data.id && this.pending.has(data.id)) {
        const { resolve, reject } = this.pending.get(data.id);
        this.pending.delete(data.id);
        if (data.error) reject(new Error(data.error.message));
        else resolve(data.result);
      } else if (data.method) {
        this.events.push(data);
      }
    };
  }

  ready() {
    return new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });
  }

  send(method, params, sessionId) {
    const id = this.nextId++;
    const payload = { id, method, params: params || {} };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(payload));
    });
  }

  close() {
    this.ws.close();
  }
}

async function waitFor(fn, timeoutMs, label) {
  const start = Date.now();
  for (;;) {
    const value = await fn();
    if (value) return value;
    if (Date.now() - start > timeoutMs) throw new Error('timeout waiting for ' + label);
    await new Promise((r) => setTimeout(r, 100));
  }
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('HTTP ' + res.status + ' for ' + url);
  return res.json();
}

async function main() {
  const chromium = findChromium();
  if (!chromium) throw new Error('no Chromium found in the usual places');
  const shots = JSON.parse(await readFile(SHOTS_JSON, 'utf8'));
  await mkdir(SHOTS_DIR, { recursive: true });
  const server = await serveGame();
  const port = server.address().port;
  const profile = await mkdtemp(join(tmpdir(), 'tanjung-shots-'));
  let debugPort = 19333;
  let browser = null;
  let version = null;
  for (let attempt = 0; attempt < 10; attempt++) {
    browser = spawn(chromium, [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--hide-scrollbars',
      '--window-size=1280,720',
      '--remote-debugging-port=' + debugPort,
      '--user-data-dir=' + profile,
      'about:blank',
    ], { stdio: 'ignore' });
    try {
      version = await waitFor(
        () => fetchJson('http://127.0.0.1:' + debugPort + '/json/version').catch(() => null),
        20000,
        'DevTools on port ' + debugPort,
      );
      break;
    } catch (err) {
      browser.kill();
      debugPort += 1;
    }
  }
  if (!version) throw new Error('Chromium DevTools never answered');

  const cdp = new CDP(version.webSocketDebuggerUrl);
  await cdp.ready();
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Runtime.enable', {}, sessionId);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, sessionId);

  let ready = 0;
  const errors = [];
  for (const shot of shots) {
    const url = 'http://127.0.0.1:' + port + '/index.html' + shot.query;
    await cdp.send('Page.navigate', { url }, sessionId);
    await waitFor(async () => {
      const r = await cdp.send('Runtime.evaluate', { expression: 'window.__shotReady', returnByValue: true }, sessionId);
      return r && r.result && r.result.value === true;
    }, 30000, '__shotReady for ' + shot.name);
    const { data } = await cdp.send(
      'Page.captureScreenshot',
      { format: 'jpeg', quality: 82, clip: { x: 0, y: 0, width: 1280, height: 720, scale: 1 } },
      sessionId,
    );
    await writeFile(join(SHOTS_DIR, shot.name), Buffer.from(data, 'base64'));
    ready += 1;
  }
  for (const ev of cdp.events) {
    if (ev.method === 'Runtime.exceptionThrown') {
      errors.push(ev.params.exceptionDetails.text + ' ' + (ev.params.exceptionDetails.exception?.description || ''));
    }
    if (ev.method === 'Runtime.consoleAPICalled' && ev.params.type === 'error') {
      errors.push(ev.params.args.map((a) => a.value || a.description || '').join(' '));
    }
  }
  cdp.close();
  browser.kill();
  await new Promise((r) => setTimeout(r, 500));
  try {
    await rm(profile, { recursive: true, force: true });
  } catch (err) {
    // A leftover browser profile is scratch: never fail the run for it.
  }
  server.close();

  console.log(ready + '/' + shots.length + ' ready, ' + errors.length + ' errors');
  for (const e of errors) console.log('ERROR: ' + e);
  if (ready !== shots.length || errors.length > 0) process.exit(1);
}

main().catch((err) => {
  console.error('tools-shots failed: ' + err.message);
  process.exit(1);
});
