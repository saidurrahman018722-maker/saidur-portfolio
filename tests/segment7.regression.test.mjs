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
      if (msg.method) {
        const set = this.listeners.get(msg.method);
        if (set) {
          for (const fn of set) fn(msg.params || {});
        }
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

  async waitUntil(predicateFn, timeoutMs = 8000, label = 'condition') {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const val = await predicateFn();
      if (val) return val;
      await sleep(50);
    }
    throw new Error(`Timed out after ${timeoutMs}ms waiting for ${label}`);
  }

  async navigate(url) {
    let loaded = false;
    const off = this.on('Page.loadEventFired', () => {
      loaded = true;
    });
    try {
      await this.send('Page.navigate', { url });
      await this.waitUntil(
        async () => loaded && (await this.eval(`document.readyState === 'complete'`)),
        15000,
        `page load (${url})`
      );
    } finally {
      off();
    }
  }

  async setViewport({ width, height, mobile = false, hasTouch = false }) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: mobile ? 2 : 1,
      mobile,
      screenWidth: width,
      screenHeight: height,
    });
    await this.send('Emulation.setTouchEmulationEnabled', {
      enabled: hasTouch,
      maxTouchPoints: hasTouch ? 5 : 1,
    });
  }

  async clickPoint(x, y) {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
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

  async pressKey(key, code = key, keyCode = 0) {
    await this.send('Input.dispatchKeyEvent', {
      type: 'rawKeyDown',
      key,
      code,
      windowsVirtualKeyCode: keyCode,
    });
    await this.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key,
      code,
      windowsVirtualKeyCode: keyCode,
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

async function run() {
  const port = await getFreePort();
  const cdpPort = await getFreePort();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saidur-seg7-reg-'));
  const browserPath = findBrowserExecutable();

  const server = spawn('node', ['server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let browser = null;
  let cdp = null;

  try {
    const baseUrl = `http://127.0.0.1:${port}`;
    await waitForHttpReady(`${baseUrl}/`);

    browser = spawn(
      browserPath,
      [
        `--remote-debugging-port=${cdpPort}`,
        `--user-data-dir=${userDataDir}`,
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage',
        '--no-first-run',
        '--no-default-browser-check',
        'about:blank',
      ],
      { stdio: 'ignore' }
    );
    await waitForHttpReady(`http://127.0.0.1:${cdpPort}/json/version`);
    const targets = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
    const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
    assert.ok(pageTarget?.webSocketDebuggerUrl, 'Expected CDP page target');

    cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    const pageErrors = [];
    cdp.on('Runtime.exceptionThrown', (params) => {
      pageErrors.push(
        params.exceptionDetails?.exception?.description ||
          params.exceptionDetails?.text ||
          'Runtime exception'
      );
    });

    // 1. /work staggered .pg-card.low must not overlap .works-bottom, footer, or sibling cards
    //    across all filter categories at 1440x900, 1024x768, and 390x844.
    const viewports = [
      { width: 1440, height: 900, mobile: false, hasTouch: false },
      { width: 1024, height: 768, mobile: false, hasTouch: false },
      { width: 390, height: 844, mobile: true, hasTouch: true },
    ];

    for (const vp of viewports) {
      await cdp.setViewport(vp);
      await cdp.navigate(`${baseUrl}/work`);
      await cdp.waitUntil(
        () => cdp.eval(`document.querySelectorAll('#archive-grid .pg-card').length > 0`),
        8000,
        `/work @ ${vp.width}`
      );
      await sleep(250);

      const filters = await cdp.eval(
        `Array.from(document.querySelectorAll('#archive-filter-group .tab')).map((b) => b.dataset.filter)`
      );

      for (const filter of [...filters, 'All']) {
        await cdp.eval(
          `document.querySelector('#archive-filter-group .tab[data-filter="' + ${JSON.stringify(filter)} + '"]').click()`
        );
        await sleep(30);

        const metrics = await cdp.eval(`(() => {
          const cards = Array.from(document.querySelectorAll('#archive-grid .pg-card'));
          const bottomBar = document.querySelector('.wk-sec .works-bottom');
          const footer = document.getElementById('site-footer');
          const rects = cards.map((c, idx) => {
            const r = c.getBoundingClientRect();
            return { idx, low: c.classList.contains('low'), top: r.top, bottom: r.bottom, left: r.left, right: r.right };
          });
          const cardOverlaps = [];
          for (let i = 0; i < rects.length; i++) {
            for (let j = i + 1; j < rects.length; j++) {
              const a = rects[i], b = rects[j];
              const xOv = Math.min(a.right, b.right) - Math.max(a.left, b.left);
              const yOv = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
              if (xOv > 1 && yOv > 1) cardOverlaps.push({ i, j, xOv, yOv });
            }
          }
          const maxCardBottom = rects.reduce((m, r) => Math.max(m, r.bottom), 0);
          const bottomBarTop = bottomBar ? bottomBar.getBoundingClientRect().top : Infinity;
          const footerTop = footer ? footer.getBoundingClientRect().top : Infinity;
          return {
            cardOverlaps,
            maxCardBottom,
            bottomBarTop,
            footerTop,
            overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth
          };
        })()`);

        assert.equal(
          metrics.cardOverlaps.length,
          0,
          `/work (${vp.width}x${vp.height}, filter="${filter}") cards overlap: ${JSON.stringify(metrics.cardOverlaps)}`
        );
        assert.ok(
          metrics.maxCardBottom <= metrics.bottomBarTop - 8,
          `/work (${vp.width}x${vp.height}, filter="${filter}") right-column .pg-card.low overlaps .works-bottom (maxCardBottom=${metrics.maxCardBottom.toFixed(1)} vs bottomBarTop=${metrics.bottomBarTop.toFixed(1)})`
        );
        assert.ok(
          metrics.maxCardBottom <= metrics.footerTop - 8,
          `/work (${vp.width}x${vp.height}, filter="${filter}") .pg-card.low overlaps footer (maxCardBottom=${metrics.maxCardBottom.toFixed(1)} vs footerTop=${metrics.footerTop.toFixed(1)})`
        );
        assert.equal(
          metrics.overflowX,
          false,
          `/work (${vp.width}x${vp.height}, filter="${filter}") introduced horizontal overflow`
        );
      }
    }

    // 2. history.back() while <dialog class="slb"> is open clears slb-open/overflow and resumes smoothScroll
    await cdp.setViewport({ width: 1440, height: 900 });
    await cdp.navigate(`${baseUrl}/`);
    await cdp.waitUntil(
      () => cdp.eval(`!!document.querySelector('#app a[href="/work"], #site-footer a[href="/work"]')`),
      8000,
      'home links'
    );
    await sleep(450);

    await cdp.eval(
      `document.querySelector('#app a[href="/work"], #site-footer a[href="/work"]').click()`
    );
    await cdp.waitUntil(
      () =>
        cdp.eval(
          `location.pathname === '/work' && !!document.querySelector('.wk-grid a[href="/work/chatwave"]')`
        ),
      8000,
      '/work route'
    );
    await sleep(450);

    await cdp.eval(`document.querySelector('.wk-grid a[href="/work/chatwave"]').click()`);
    await cdp.waitUntil(
      () =>
        cdp.eval(`location.pathname === '/work/chatwave' && !!document.querySelector('.shots-slide')`),
      8000,
      '/work/chatwave route'
    );
    await sleep(450);

    await cdp.eval(`document.querySelector('.shots-slide[data-slide-idx="0"]').click()`);
    await cdp.waitUntil(
      () => cdp.eval(`document.getElementById('lightbox-modal')?.open === true`),
      5000,
      'lightbox open'
    );

    await cdp.eval(`history.back()`);
    await sleep(50);
    await cdp.eval(`history.back()`);
    await cdp.waitUntil(() => cdp.eval(`location.pathname === '/'`), 8000, 'back to /');
    await sleep(250);

    const backState = await cdp.eval(`({
      open: document.getElementById('lightbox-modal')?.open,
      hasOpen: document.getElementById('lightbox-modal')?.hasAttribute('open'),
      slbOpen: document.documentElement.classList.contains('slb-open'),
      bodyOverflow: document.body.style.overflow
    })`);
    assert.equal(backState.open, false);
    assert.equal(backState.hasOpen, false);
    assert.equal(backState.slbOpen, false);
    assert.equal(backState.bodyOverflow, '');

    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseWheel',
      x: 720,
      y: 450,
      deltaX: 0,
      deltaY: 400,
    });
    await sleep(350);
    const wheelScrollY = await cdp.eval(`window.scrollY`);
    assert.ok(wheelScrollY > 50, `Expected smoothScroll to resume on / after back(), got scrollY=${wheelScrollY}`);

    // 3. /inquire XSS escaping, .iw-edit round-trip, and document keydown cleanup on navigating away
    // Install a keydown listener tracker on `/` before SPA-navigating to `/inquire`
    await cdp.eval(`(() => {
      const tracked = new Set();
      const origAdd = document.addEventListener.bind(document);
      const origRemove = document.removeEventListener.bind(document);
      window.__trackKeydown = false;
      window.__trackedKeydownListeners = tracked;
      document.addEventListener = function(type, listener, options) {
        if (window.__trackKeydown && type === 'keydown' && typeof listener === 'function') {
          tracked.add(listener);
        }
        return origAdd(type, listener, options);
      };
      document.removeEventListener = function(type, listener, options) {
        if (type === 'keydown' && typeof listener === 'function') {
          tracked.delete(listener);
        }
        return origRemove(type, listener, options);
      };
    })()`);

    await cdp.eval(`
      window.__trackKeydown = true;
      document.querySelector('#site-footer a[href="/inquire"], #app a[href="/inquire"]').click();
    `);
    await cdp.waitUntil(
      () => cdp.eval(`location.pathname === '/inquire' && !!document.querySelector('#inquire-wizard .iw-opt')`),
      8000,
      '/inquire'
    );
    await sleep(450);

    const mountedListenersCount = await cdp.eval(`(() => {
      window.__trackKeydown = false;
      return window.__trackedKeydownListeners.size;
    })()`);
    assert.equal(mountedListenersCount, 1, `Expected /inquire to register 1 document keydown listener, got ${mountedListenersCount}`);

    await cdp.pressKey('1', 'Digit1', 49);
    await cdp.eval(`document.getElementById('wizard-next').click()`);
    await cdp.pressKey('2', 'Digit2', 50);
    await cdp.eval(`document.getElementById('wizard-next').click()`);
    await cdp.eval(`document.querySelector('.iw-opt').click()`);

    const xssName = '<img src=x onerror="window.__xss=1"> & "12345"';
    const xssNotes = '<script>window.__xss2=1</script> <b>bold</b>';
    await cdp.eval(`(() => {
      const name = document.getElementById('inq-name');
      name.focus();
      name.value = ${JSON.stringify(xssName)};
      name.dispatchEvent(new Event('input', { bubbles: true }));
      const email = document.getElementById('inq-email');
      email.value = 'test@example.com';
      email.dispatchEvent(new Event('input', { bubbles: true }));
      const notes = document.getElementById('inq-notes');
      notes.value = ${JSON.stringify(xssNotes)};
      notes.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('wizard-next').click();
    })()`);

    const step4Check = await cdp.eval(`({
      hasSubmit: !!document.getElementById('wizard-submit'),
      xss: Boolean(window.__xss || window.__xss2),
      imgs: document.querySelectorAll('#inquire-wizard img').length,
      scripts: document.querySelectorAll('#inquire-wizard script').length,
      bolds: document.querySelectorAll('#inquire-wizard b').length,
      summaryValues: Array.from(document.querySelectorAll('#inquire-wizard .iw-sum dd')).map((d) => d.textContent)
    })`);
    assert.equal(step4Check.hasSubmit, true, 'Expected Step 4 Review (#wizard-submit) to render');
    assert.equal(step4Check.xss, false);
    assert.equal(step4Check.imgs, 0);
    assert.equal(step4Check.scripts, 0);
    assert.equal(step4Check.bolds, 0);
    assert.equal(step4Check.summaryValues[3], xssName);
    assert.equal(step4Check.summaryValues[5], xssNotes);

    // Exercise .iw-edit round-trip back to Step 3, update name with special HTML chars, and submit to Confirmation
    await cdp.eval(`document.querySelector('.iw-edit[data-focus-id="inq-name"]').click()`);
    const editState = await cdp.eval(`({
      focusedId: document.activeElement?.id,
      nameVal: document.getElementById('inq-name')?.value,
      notesVal: document.getElementById('inq-notes')?.value
    })`);
    assert.equal(editState.focusedId, 'inq-name');
    assert.equal(editState.nameVal, xssName);
    assert.equal(editState.notesVal, xssNotes);

    const editedName = '<Alice & "Bob">';
    await cdp.eval(`(() => {
      const name = document.getElementById('inq-name');
      name.value = ${JSON.stringify(editedName)};
      name.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('wizard-next').click();
    })()`);
    await cdp.eval(`document.getElementById('wizard-submit').click()`);

    const confirmCheck = await cdp.eval(`({
      statusText: document.querySelector('#inquire-wizard .status-pill')?.textContent?.trim(),
      heading: document.querySelector('#inquire-wizard .iw-h')?.textContent,
      brief: document.querySelector('#inquire-wizard .brief-summary')?.textContent,
      xss: Boolean(window.__xss || window.__xss2),
      scripts: document.querySelectorAll('#inquire-wizard script').length,
      bolds: document.querySelectorAll('#inquire-wizard b').length
    })`);
    assert.equal(confirmCheck.statusText, 'Brief ready');
    assert.equal(confirmCheck.heading, `Thanks, ${editedName}!`);
    assert.ok(confirmCheck.brief?.includes(editedName), 'Confirmation brief should include escaped edited name');
    assert.ok(confirmCheck.brief?.includes(xssNotes), 'Confirmation brief should include escaped notes');
    assert.equal(confirmCheck.xss, false);
    assert.equal(confirmCheck.scripts, 0);
    assert.equal(confirmCheck.bolds, 0);

    // Navigate back to `/` and verify /inquire's document keydown listener was removed cleanly
    await cdp.eval(`document.querySelector('#site-header a.mark-home').click()`);
    await cdp.waitUntil(() => cdp.eval(`location.pathname === '/'`), 8000, 'home after /inquire');
    await sleep(450);

    const remainingKeydownListeners = await cdp.eval(`window.__trackedKeydownListeners.size`);
    assert.equal(
      remainingKeydownListeners,
      0,
      `Expected /inquire keydown listener to be removed on navigation to /, still found ${remainingKeydownListeners}`
    );

    await cdp.pressKey('1', 'Digit1', 49);
    await sleep(100);

    assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join(' | ')}`);
    console.log('Segment 7 regression checks passed.');
  } finally {
    await cdp?.close();
    killProcessTree(browser);
    killProcessTree(server);
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
