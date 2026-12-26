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

const waitForHttpReady = async (url, timeoutMs = 10000) => {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
      lastError = new Error(`HTTP ${res.status}`);
    } catch (err) {
      lastError = err;
    }
    await sleep(100);
  }
  throw new Error(`Server did not become ready at ${url}: ${lastError?.message || 'timeout'}`);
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
    await sleep(300);
  }

  async setViewport({ width, height, mobile = false, hasTouch = false }) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile,
      screenWidth: width,
      screenHeight: height,
    });
    await this.send('Emulation.setTouchEmulationEnabled', {
      enabled: hasTouch,
      maxTouchPoints: hasTouch ? 5 : 1,
    });
  }

  async click(x, y) {
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x,
      y,
      button: 'none',
      pointerType: 'mouse',
    });
    await this.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x,
      y,
      button: 'left',
      clickCount: 1,
    });
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x,
      y,
      button: 'left',
      clickCount: 1,
    });
  }

  close() {
    try {
      this.ws?.close();
    } catch {
      // ignore
    }
  }
}

const main = async () => {
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const serverProc = spawn(process.execPath, ['server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port) },
    stdio: 'ignore',
  });

  let browserProc = null;
  let userDataDir = null;
  let cdp = null;

  try {
    await waitForHttpReady(`${baseUrl}/`);
    const browserExe = findBrowserExecutable();
    const debugPort = await getFreePort();
    userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'seg6-reg-'));

    browserProc = spawn(
      browserExe,
      [
        '--headless=new',
        `--remote-debugging-port=${debugPort}`,
        `--user-data-dir=${userDataDir}`,
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-gpu',
        '--window-size=1440,900',
        'about:blank',
      ],
      { stdio: 'ignore' }
    );

    await waitForHttpReady(`http://127.0.0.1:${debugPort}/json/version`);
    const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
    const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
    cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    // Regression 1 & 2 (Desktop 1440x900)
    await cdp.setViewport({ width: 1440, height: 900, mobile: false, hasTouch: false });
    await cdp.navigate(`${baseUrl}/`);
    await cdp.waitUntil(() => cdp.eval(`!!document.getElementById('footer-hi-btn')`), 5000, 50, 'footer mount');

    const rigBounds = await cdp.eval(`(() => {
      document.getElementById('site-footer').scrollIntoView({ behavior: 'instant', block: 'end' });
      const rig = document.querySelector('#footer-figure .rig');
      const r = rig.getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    })()`);
    await sleep(300);

    // 1. Verify footer_wave.png blends cleanly into #10110f without a dark #000000 box
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    const samples = await cdp.eval(`(async () => {
      const img = new Image();
      img.src = 'data:image/png;base64,${shot.data}';
      await new Promise((res) => { img.onload = res; });
      const cv = document.createElement('canvas');
      cv.width = img.width;
      cv.height = img.height;
      const ctx = cv.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const px = (x, y) => Array.from(ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data.slice(0, 3));
      const b = ${JSON.stringify(rigBounds)};
      return {
        footerOutside: px(b.left - 80, b.top + b.height * 0.5),
        rigTopLeftBg: px(b.left + b.width * 0.14, b.top + b.height * 0.16),
        rigTopRightBg: px(b.left + b.width * 0.90, b.top + b.height * 0.16),
      };
    })()`);

    for (const [label, rgb] of Object.entries(samples)) {
      const [r, g, b] = rgb;
      assert.ok(
        Math.abs(r - 16) <= 3 && Math.abs(g - 17) <= 3 && Math.abs(b - 15) <= 3,
        `Expected ${label} pixel to match #10110f [16,17,15] (+/-3), got [${rgb.join(',')}] (visible dark rectangular backdrop seam)`
      );
    }

    // 2. Verify #footer-hi-btn click triggers hiPop CSS animation
    const hiPos = await cdp.eval(`(() => {
      const r = document.getElementById('footer-hi-btn').getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    await cdp.click(hiPos.x, hiPos.y);
    await sleep(30);
    const hiAfterClick = await cdp.eval(`(() => {
      const hi = document.getElementById('footer-hi-btn');
      return {
        text: hi.querySelector('.inq-hi-t')?.textContent,
        classes: Array.from(hi.classList),
        animationName: getComputedStyle(hi).animationName,
      };
    })()`);
    assert.notEqual(hiAfterClick.text, 'Hi there!', 'Greeting text should advance on click');
    assert.equal(
      hiAfterClick.animationName,
      'hiPop',
      `#footer-hi-btn click should trigger hiPop animation (classes=${JSON.stringify(hiAfterClick.classes)}), got animationName="${hiAfterClick.animationName}"`
    );

    // 3. Verify Mobile (390x844) .inq-figure sits cleanly between .inq-row2 and .foot
    await cdp.setViewport({ width: 390, height: 844, mobile: true, hasTouch: true });
    await cdp.navigate(`${baseUrl}/`);
    await cdp.waitUntil(() => cdp.eval(`!!document.getElementById('footer-figure')`), 5000, 50, 'mobile footer mount');
    const mobileOrder = await cdp.eval(`(() => {
      const r = (id) => {
        const el = typeof id === 'string' ? document.querySelector(id) : id;
        const b = el.getBoundingClientRect();
        return { top: b.top + window.scrollY, bottom: b.bottom + window.scrollY };
      };
      return {
        inqH: r('#inq-h'),
        row2: r('.inq-row2'),
        fig: r('#footer-figure'),
        foot: r('.foot'),
      };
    })()`);

    assert.ok(
      mobileOrder.row2.bottom <= mobileOrder.fig.top && mobileOrder.fig.bottom <= mobileOrder.foot.top,
      `Mobile <=860px .inq-figure must sit between .inq-row2 and .foot, got row2.bottom=${mobileOrder.row2.bottom.toFixed(1)}, fig=[${mobileOrder.fig.top.toFixed(1)}..${mobileOrder.fig.bottom.toFixed(1)}], foot.top=${mobileOrder.foot.top.toFixed(1)}`
    );

    console.log('ALL SEGMENT 6 REGRESSION CHECKS PASSED.');
  } finally {
    cdp?.close();
    killProcessTree(browserProc);
    killProcessTree(serverProc);
    if (userDataDir) {
      try {
        fs.rmSync(userDataDir, { recursive: true, force: true });
      } catch {
        // ignore
      }
    }
  }
};

main().catch((err) => {
  console.error('SEGMENT 6 REGRESSION FAILURE:', err);
  process.exit(1);
});
