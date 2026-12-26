import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const BROWSER_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const getFreePort = () =>
  new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });

const findBrowserExecutable = () => {
  for (const candidate of BROWSER_CANDIDATES) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error(`No Chrome/Edge executable found. Checked:\n${BROWSER_CANDIDATES.join('\n')}`);
};

const killProcessTree = (proc) => {
  if (!proc || proc.exitCode !== null) return;
  try {
    if (process.platform === 'win32' && proc.pid) {
      spawnSync('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      proc.kill('SIGKILL');
    }
  } catch {
    try {
      proc.kill();
    } catch {
      // ignore
    }
  }
};

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      const onOpen = () => {
        this.ws.removeEventListener('open', onOpen);
        this.ws.removeEventListener('error', onError);
        resolve();
      };
      const onError = (err) => {
        this.ws.removeEventListener('open', onOpen);
        this.ws.removeEventListener('error', onError);
        reject(new Error(`CDP WebSocket error: ${err?.message || 'connection failed'}`));
      };
      this.ws.addEventListener('open', onOpen);
      this.ws.addEventListener('error', onError);
    });

    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id) {
        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          if (msg.error) entry.reject(new Error(`CDP ${entry.method}: ${msg.error.message}`));
          else entry.resolve(msg.result);
        }
        return;
      }
      if (msg.method && this.listeners.has(msg.method)) {
        for (const fn of this.listeners.get(msg.method)) fn(msg.params || {});
      }
    });
  }

  send(method, params = {}, timeoutMs = 15000) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout (${timeoutMs}ms) waiting for ${method}`));
      }, timeoutMs);
      this.pending.set(id, {
        method,
        resolve: (res) => {
          clearTimeout(timer);
          resolve(res);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, new Set());
    this.listeners.get(method).add(fn);
    return () => this.listeners.get(method)?.delete(fn);
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res.exceptionDetails) {
      throw new Error(
        res.exceptionDetails.exception?.description ||
          res.exceptionDetails.text ||
          'Unknown evaluation error'
      );
    }
    return res.result?.value;
  }

  async waitUntil(predicateFn, timeoutMs = 8000, intervalMs = 60, label = 'condition') {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const val = await predicateFn();
      if (val) return val;
      await sleep(intervalMs);
    }
    throw new Error(`Timed out after ${timeoutMs}ms waiting for ${label}`);
  }

  async navigate(url, timeoutMs = 15000) {
    let loaded = false;
    const off = this.on('Page.loadEventFired', () => {
      loaded = true;
    });
    try {
      await this.send('Page.navigate', { url }, timeoutMs);
      await this.waitUntil(
        async () => loaded && (await this.eval(`document.readyState === 'complete'`)),
        timeoutMs,
        60,
        `page load (${url})`
      );
    } finally {
      off();
    }
  }

  async close() {
    try {
      this.ws?.close();
    } catch {
      // ignore
    }
  }
}

const rectsOverlap = (a, b, pad = 1) =>
  a.left < b.right - pad &&
  a.right > b.left + pad &&
  a.top < b.bottom - pad &&
  a.bottom > b.top + pad;

const main = async () => {
  const port = await getFreePort();
  const server = spawn(process.execPath, ['server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port) },
    stdio: 'ignore',
  });
  const baseUrl = `http://127.0.0.1:${port}`;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'challenger-reg-'));
  let browserProc = null;
  let cdp = null;

  try {
    const deadline = Date.now() + 8000;
    while (Date.now() < deadline) {
      try {
        if ((await fetch(baseUrl)).ok) break;
      } catch {
        // retry
      }
      await sleep(80);
    }

    const exe = findBrowserExecutable();
    browserProc = spawn(
      exe,
      [
        '--headless=new',
        '--remote-debugging-port=0',
        `--user-data-dir=${userDataDir}`,
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-gpu',
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
        '--window-size=1440,900',
        'about:blank',
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );

    let stderrBuf = '';
    const debugPort = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Browser timeout: ${stderrBuf}`)), 15000);
      browserProc.stderr.on('data', (chunk) => {
        stderrBuf += chunk.toString();
        const m = stderrBuf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
        if (m) {
          clearTimeout(timer);
          resolve(Number(m[1]));
        }
      });
    });

    const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
    const target = targets.find((t) => t.type === 'page');
    cdp = new CDPClient(target.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
      screenWidth: 1440,
      screenHeight: 900,
    });

    await cdp.navigate(`${baseUrl}/`);
    await cdp.waitUntil(
      () =>
        cdp.eval(`(() => {
          const l = document.getElementById('site-loader');
          const gone = !l || l.classList.contains('leave') || Number(getComputedStyle(l).opacity) === 0;
          return gone && Boolean(document.querySelector('#capx .cap-card:not([hidden]) .cap-card-char'));
        })()`),
      8000,
      60,
      'home ready'
    );
    await cdp.eval(`document.fonts?.ready?.then(() => true) ?? true`);
    await sleep(120);

    // Regression 1: #cap-b4 (Interactive Frontend & 3D, #g-burst) must spin like other starburst/burst glyphs
    const burstTile = await cdp.eval(`(() => {
      const gl = document.querySelector('#cap-b4 .gl');
      if (!gl) return null;
      return {
        href: gl.querySelector('use')?.getAttribute('href'),
        hasSpin: gl.classList.contains('spin'),
        animDuration: getComputedStyle(gl).animationDuration,
      };
    })()`);
    assert.ok(burstTile, 'Missing #cap-b4 .gl');
    assert.equal(burstTile.href, '#g-burst');
    assert.equal(
      burstTile.hasSpin,
      true,
      '#cap-b4 (#g-burst / starburst) must have .spin class (SPIN_GLYPHS must include starburst)'
    );
    assert.equal(burstTile.animDuration, '16s');

    // Regression 2: Across all desktop widths (1440..861), .cap-card-char must NOT overlap
    // left-column text/tags/work pills, must NOT clip past .cap-card right edge, and must stay >= 42% card height.
    for (const width of [1440, 1280, 1024, 960, 900, 865, 861]) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width,
        height: 900,
        deviceScaleFactor: 1,
        mobile: false,
        screenWidth: width,
        screenHeight: 900,
      });
      await sleep(120);

      const m = await cdp.eval(`(() => {
        const card = document.querySelector('#capx .cap-card:not([hidden])');
        const ch = card?.querySelector('.cap-card-char');
        const h = card?.querySelector('.cap-card-h');
        const d = card?.querySelector('.cap-card-d');
        const tags = card?.querySelector('.cap-card-tags');
        const work = card?.querySelector('.cap-card-work');
        const r = (el) => (el ? el.getBoundingClientRect().toJSON() : null);
        return {
          card: r(card),
          ch: r(ch),
          h: r(h),
          d: r(d),
          tags: r(tags),
          work: r(work),
        };
      })()`);

      assert.ok(m.card && m.ch && m.tags && m.work, `Width ${width}px: missing .cap-card elements`);
      assert.ok(
        m.ch.right <= m.card.right + 1,
        `Width ${width}px: .cap-card-char right edge (${m.ch.right.toFixed(1)}) clips outside .cap-card (${m.card.right.toFixed(1)})`
      );
      assert.ok(
        !rectsOverlap(m.ch, m.h) &&
          !rectsOverlap(m.ch, m.d) &&
          !rectsOverlap(m.ch, m.tags) &&
          !rectsOverlap(m.ch, m.work),
        `Width ${width}px: .cap-card-char (left=${m.ch.left.toFixed(1)}) overlaps left-column content (tags.right=${m.tags.right.toFixed(1)}, work.right=${m.work.right.toFixed(1)})`
      );
      assert.ok(
        m.ch.height >= m.card.height * 0.42,
        `Width ${width}px: .cap-card-char height (${m.ch.height.toFixed(1)}) < 42% of .cap-card height (${m.card.height.toFixed(1)})`
      );
    }

    console.log('ALL CHALLENGER REGRESSION CHECKS PASSED.');
  } finally {
    if (cdp) await cdp.close();
    killProcessTree(browserProc);
    killProcessTree(server);
    await sleep(150);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
};

main().catch((err) => {
  console.error('CHALLENGER REGRESSION FAILURE:', err);
  process.exitCode = 1;
});
