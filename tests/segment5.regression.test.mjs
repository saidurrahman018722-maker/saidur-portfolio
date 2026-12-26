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

  async waitUntil(predicateFn, timeoutMs = 8000, intervalMs = 50, label = 'condition') {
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
        50,
        `page load (${url})`
      );
    } finally {
      off();
    }
  }

  async pressTab() {
    await this.send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'Tab',
      code: 'Tab',
      windowsVirtualKeyCode: 9,
      nativeVirtualKeyCode: 9,
    });
    await this.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'Tab',
      code: 'Tab',
      windowsVirtualKeyCode: 9,
      nativeVirtualKeyCode: 9,
    });
  }

  async close() {
    try {
      this.ws?.close();
    } catch {
      // ignore
    }
  }
}

const waitForHomeReady = async (cdp) => {
  await cdp.waitUntil(
    () => cdp.eval(`Boolean(document.querySelector('#cards-2 .card') && document.querySelector('#cards-3 .card'))`),
    8000,
    50,
    'home marquees'
  );
  await cdp.waitUntil(
    () =>
      cdp.eval(`(() => {
        const loader = document.getElementById('site-loader');
        if (!loader) return true;
        const st = getComputedStyle(loader);
        return loader.classList.contains('leave') || st.display === 'none' || st.pointerEvents === 'none' || Number(st.opacity) === 0;
      })()`),
    4000,
    50,
    'loader dismissal'
  );
  await sleep(150);
};

const main = async () => {
  const port = await getFreePort();
  const server = spawn(process.execPath, ['server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port) },
    stdio: 'ignore',
  });
  const baseUrl = `http://127.0.0.1:${port}`;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'seg5-reg-'));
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

    // Regression 1: Keyboard focus framing on cards[0..4] (especially cards[0] when x < 0)
    await cdp.navigate(`${baseUrl}/`);
    await waitForHomeReady(cdp);

    // Wait until auto-scroll has shifted #cards-2 and #cards-3 away from 0
    await cdp.waitUntil(
      () =>
        cdp.eval(`(() => {
          const c2 = new DOMMatrixReadOnly(getComputedStyle(document.querySelector('#cards-2 .mq-track')).transform).m41;
          const c3 = new DOMMatrixReadOnly(getComputedStyle(document.querySelector('#cards-3 .mq-track')).transform).m41;
          return c2 < -10 && c3 < -100;
        })()`),
      4000,
      50,
      'marquee auto-scroll start'
    );

    for (const mqId of ['cards-2', 'cards-3']) {
      await cdp.eval(`(() => {
        const mq = document.getElementById(${JSON.stringify(mqId)});
        mq.scrollIntoView({ behavior: 'instant', block: 'center' });
        mq.querySelector('.card').focus();
      })()`);
      await sleep(120);

      for (let step = 0; step < 5; step++) {
        const info = await cdp.eval(`(() => {
          const mq = document.getElementById(${JSON.stringify(mqId)});
          const active = document.activeElement;
          const mqR = mq.getBoundingClientRect();
          const cR = active?.getBoundingClientRect?.();
          return {
            isCard: Boolean(active && mq.contains(active) && active.classList.contains('card')),
            href: active?.getAttribute?.('href') || null,
            scrollLeft: mq.scrollLeft,
            mqLeft: mqR.left,
            mqRight: mqR.right,
            cardLeft: cR ? cR.left : null,
            cardRight: cR ? cR.right : null,
          };
        })()`);

        assert.ok(info.isCard, `#${mqId} step ${step} lost card focus`);
        assert.equal(info.scrollLeft, 0, `#${mqId} step ${step} mutated mq.scrollLeft (${info.scrollLeft})`);
        assert.ok(
          info.cardLeft >= info.mqLeft - 2 && info.cardRight <= info.mqRight + 2,
          `#${mqId} step ${step} (${info.href}) was not framed inside .mq: card=[${info.cardLeft}, ${info.cardRight}], mq=[${info.mqLeft}, ${info.mqRight}]`
        );

        await cdp.pressTab();
        await sleep(100);
      }

      const afterUnique = await cdp.eval(`(() => {
        const mq = document.getElementById(${JSON.stringify(mqId)});
        return Boolean(document.activeElement && mq.contains(document.activeElement));
      })()`);
      assert.equal(afterUnique, false, `#${mqId} Tab must skip duplicate cards (aria-hidden/tabindex=-1)`);
    }

    // Regression 2: Pointer click with <= 4px jitter and realistic 40ms press hold on cards[0]
    // while cards[0] is partially scrolled off the left edge (-120px < left < -5px)
    await cdp.navigate(`${baseUrl}/`);
    await waitForHomeReady(cdp);

    const targetCard = await cdp.waitUntil(
      () =>
        cdp.eval(`(() => {
          const mq = document.getElementById('cards-2');
          mq.scrollIntoView({ behavior: 'instant', block: 'center' });
          const c0 = mq.querySelector('.card');
          const r = c0.getBoundingClientRect();
          if (r.left < -5 && r.right > 200) {
            return {
              x: Math.round((Math.max(40, r.left) + Math.min(1400, r.right)) / 2),
              y: Math.round(r.top + r.height / 2),
              href: c0.getAttribute('href'),
            };
          }
          return null;
        })()`),
      4000,
      40,
      'cards[0] partially past left edge'
    );

    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: targetCard.x,
      y: targetCard.y,
      button: 'none',
      pointerType: 'mouse',
    });
    await sleep(50);
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x: targetCard.x,
      y: targetCard.y,
      button: 'left',
      buttons: 1,
      clickCount: 1,
      pointerType: 'mouse',
    });
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: targetCard.x + 2,
      y: targetCard.y - 2,
      button: 'none',
      buttons: 1,
      pointerType: 'mouse',
    });
    await sleep(40);
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x: targetCard.x + 2,
      y: targetCard.y - 2,
      button: 'left',
      buttons: 0,
      clickCount: 1,
      pointerType: 'mouse',
    });

    await cdp.waitUntil(
      () => cdp.eval(`location.pathname === ${JSON.stringify(targetCard.href)}`),
      3000,
      50,
      `jitter click navigation to ${targetCard.href}`
    );

    console.log('ALL SEGMENT 5 REGRESSION CHECKS PASSED.');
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
  console.error('SEGMENT 5 REGRESSION FAILURE:', err);
  process.exitCode = 1;
});
