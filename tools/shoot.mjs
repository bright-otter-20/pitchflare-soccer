// PITCHFLARE screenshot tool: serves game/ locally, drives headless Chrome
// over CDP with Node's built-in WebSocket, stages each ?shot= scene and
// captures it as JPEG. Node 22+ standard library only; no dependencies.
// Usage: node tools/shoot.mjs [shots.json path]
// Chrome: ~/.cache/puppeteer/chrome/*/chrome-linux64/chrome (or $CHROME_BIN).

import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GAME_DIR = join(ROOT, 'game');
const SHOTS_DIR = join(ROOT, 'screenshots');
const SHOTS_JSON = process.argv[2] ?? join(ROOT, 'shots.json');
const MAX_BYTES = 262144;

const CHROME =
  process.env.CHROME_BIN ??
  (await findChrome().catch(() => null));
if (!CHROME) {
  console.error('shoot: no Chrome found under ~/.cache/puppeteer/chrome/');
  process.exit(1);
}

async function findChrome() {
  const { readdir } = await import('node:fs/promises');
  const base = join(process.env.HOME, '.cache', 'puppeteer', 'chrome');
  for (const dir of await readdir(base)) {
    const p = join(base, dir, 'chrome-linux64', 'chrome');
    try {
      await stat(p);
      return p;
    } catch { /* try next */ }
  }
  throw new Error('no chrome');
}

const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

function serve() {
  return new Promise((resolveServer) => {
    const server = createServer((req, res) => {
      const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const path = join(GAME_DIR, url === '/' ? 'index.html' : url);
      if (!path.startsWith(GAME_DIR)) {
        res.writeHead(403);
        res.end();
        return;
      }
      const stream = createReadStream(path);
      stream.on('open', () => {
        res.writeHead(200, { 'Content-Type': MIME[extname(path)] ?? 'application/octet-stream' });
        stream.pipe(res);
      });
      stream.on('error', () => {
        res.writeHead(404);
        res.end('not found');
      });
    });
    server.listen(0, '127.0.0.1', () => resolveServer(server));
  });
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function httpJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    };
  }

  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const r = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (r.exceptionDetails) throw new Error(`page error: ${JSON.stringify(r.exceptionDetails)}`);
    return r.result.value;
  }

  async waitFor(expression, timeoutMs = 15000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      try {
        if (await this.eval(expression)) return true;
      } catch { /* page still loading */ }
      await sleep(100);
    }
    throw new Error(`timeout waiting for: ${expression}`);
  }
}

async function shootOne(cdp, base, shot, quality) {
  const url = `${base}/index.html${shot.query}`;
  await cdp.send('Page.navigate', { url });
  const scene = shot.name.replace(/^\d+-/, '').replace(/\.jpe?g$/, '');
  await cdp.waitFor(
    `window.__pitchflare && window.__pitchflare.ready && window.__pitchflare.shot === ${JSON.stringify(scene)}`,
    20000,
  );
  await sleep(350); // let the staged frame settle (fonts, first paints)
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'jpeg',
    quality,
  });
  return Buffer.from(data, 'base64');
}

async function main() {
  const shots = JSON.parse(await readFile(SHOTS_JSON, 'utf8'));
  await mkdir(SHOTS_DIR, { recursive: true });
  const server = await serve();
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;

  const chrome = spawn(CHROME, [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--hide-scrollbars',
    '--window-size=1280,720',
    `--remote-debugging-port=0`,
    '--user-data-dir=/tmp/pitchflare-chrome-profile',
    'about:blank',
  ], { stdio: 'ignore' });

  try {
    // Find the DevTools port Chrome picked.
    let wsUrl = null;
    for (let i = 0; i < 50 && !wsUrl; i++) {
      await sleep(200);
      try {
        const targets = await httpJson(`http://127.0.0.1:${await devtoolsPort(chrome)}/json/list`).catch(() => null);
        if (targets) {
          const page = targets.find((t) => t.type === 'page');
          if (page) wsUrl = page.webSocketDebuggerUrl;
        }
      } catch { /* not up yet */ }
    }
    if (!wsUrl) throw new Error('could not reach Chrome DevTools');
    const ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => {
      ws.onopen = res;
      ws.onerror = rej;
    });
    const cdp = new CDP(ws);
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1280, height: 720, deviceScaleFactor: 1, mobile: false,
    });

    for (const shot of shots) {
      let quality = 88;
      let buf = await shootOne(cdp, base, shot, quality);
      while (buf.length > MAX_BYTES && quality > 55) {
        quality -= 8;
        buf = await shootOne(cdp, base, shot, quality);
      }
      const out = join(SHOTS_DIR, shot.name);
      await writeFile(out, buf);
      const st = await stat(out);
      console.log(`${shot.name}: ${st.size} bytes (quality ${quality})${st.size > MAX_BYTES ? ' — OVER 256KiB!' : ''}`);
      if (st.size > MAX_BYTES) process.exitCode = 1;
    }
    ws.close();
  } finally {
    chrome.kill('SIGKILL');
    server.close();
  }
}

// Chrome prints its DevTools port to stderr; easier: ask the OS via /proc is
// fragile, so instead read the port from the DevToolsActivePort file Chrome
// writes into the profile dir.
async function devtoolsPort() {
  for (let i = 0; i < 50; i++) {
    const f = '/tmp/pitchflare-chrome-profile/DevToolsActivePort';
    if (existsSync(f)) return Number(readFileSync(f, 'utf8').split('\n')[0]);
    await sleep(200);
  }
  throw new Error('DevToolsActivePort never appeared');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
