// tools-shots.mjs — renders the 4 screenshots with Playwright Chromium.
// Serves game/ on a scratch port, waits for window.__shotReady in each
// ?shot= preset, and writes 1280x720 JPEGs (quality 82) to screenshots/.
// Prints "4/4 ready, 0 errors" and exits non-zero on any failure.

import { createServer } from "node:http";
import { readFile, writeFile, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, dirname, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("/opt/muse/assets/spaces/ts-runtime/dist/node_modules/playwright");

const root = dirname(fileURLToPath(import.meta.url));
const gameDir = join(root, "game");
const shotsDir = join(root, "screenshots");

const SHOTS = [
  { n: 1, file: "1-cover.jpg" },
  { n: 2, file: "2-cottage.jpg" },
  { n: 3, file: "3-lamp.jpg" },
  { n: 4, file: "4-win.jpg" },
];

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

function serve() {
  return new Promise((resolveServe) => {
    const server = createServer(async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        let p = normalize(join(gameDir, decodeURIComponent(url.pathname)));
        if (!p.startsWith(gameDir)) {
          res.writeHead(403);
          res.end();
          return;
        }
        if (p.endsWith("/")) p = join(p, "index.html");
        const data = await readFile(p);
        res.writeHead(200, { "content-type": MIME[extname(p)] || "application/octet-stream" });
        res.end(data);
      } catch (e) {
        res.writeHead(404);
        res.end("not found");
      }
    });
    server.listen(0, "127.0.0.1", () => resolveServe(server));
  });
}

const server = await serve();
const port = server.address().port;
let errors = 0;
let ready = 0;
// Launch the cached Playwright Chromium directly: the system Chrome needs
// the sandbox launcher, and the sandboxed browser cannot reach this
// process's scratch HTTP server on loopback, so the audit runtime's launch
// is wrong for this tool.
const browser = await chromium.launch({
  executablePath: join(process.env.HOME, ".cache/ms-playwright/chromium-1148/chrome-linux/chrome"),
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
try {
  for (const shot of SHOTS) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    try {
      await page.goto("http://127.0.0.1:" + port + "/index.html?shot=" + shot.n, { waitUntil: "load" });
      await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 15000 });
      const buf = await page.screenshot({ type: "jpeg", quality: 82 });
      const out = join(shotsDir, shot.file);
      await writeFile(out, buf);
      const info = await stat(out);
      const withinCap = info.size <= 262144;
      if (!withinCap) errors += 1;
      ready += withinCap ? 1 : 0;
      console.log(
        "shot " + shot.n + " (" + shot.file + "): " + info.size + " bytes" + (withinCap ? "" : " OVER 256KiB CAP")
      );
    } catch (e) {
      errors += 1;
      console.log("shot " + shot.n + " ERROR: " + e.message);
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}

console.log(ready + "/4 ready, " + errors + " errors");
if (errors > 0 || ready !== 4) process.exit(1);
