import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LABS } from '../js/data/labs.js';
import { PROJECTS, countProjectsByCategory } from '../js/data/projects.js';
import { CAPABILITIES } from '../js/data/capabilities.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const SYNTAX_TARGETS = [
  'js/router.js',
  'js/lib/smoothScroll.js',
  'js/components/lightbox.js',
  'js/components/glyphs.js',
  'js/data/profile.js',
  'js/views/work.js',
  'js/views/caseStudy.js',
  'js/views/capabilities.js',
  'js/views/about.js',
  'js/views/labs.js',
  'js/views/inquire.js',
  'tests/segment7.test.mjs',
];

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
        cleanup();
        resolve();
      };
      const onError = (err) => {
        cleanup();
        reject(new Error(`CDP WebSocket error: ${err?.message || 'connection failed'}`));
      };
      const cleanup = () => {
        this.ws.removeEventListener('open', onOpen);
        this.ws.removeEventListener('error', onError);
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
          if (msg.error) {
            entry.reject(new Error(`CDP ${entry.method}: ${msg.error.message}`));
          } else {
            entry.resolve(msg.result);
          }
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
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error(`CDP socket not open for ${method}`));
    }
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
      const desc =
        res.exceptionDetails.exception?.description ||
        res.exceptionDetails.text ||
        'Unknown evaluation error';
      throw new Error(`Page eval threw: ${desc}`);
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
    await this.send('Emulation.setEmitTouchEventsForMouse', {
      enabled: hasTouch,
      configuration: hasTouch ? 'mobile' : 'desktop',
    });
  }

  async moveMouse(x, y) {
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x,
      y,
      button: 'none',
      pointerType: 'mouse',
    });
  }

  async clickMouse(x, y) {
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
      pointerType: 'mouse',
    });
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x,
      y,
      button: 'left',
      clickCount: 1,
      pointerType: 'mouse',
    });
  }

  async tapTouch(x, y) {
    await this.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y, id: 1 }],
    });
    await sleep(30);
    await this.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
  }

  async pressKey(key, code = key, windowsVirtualKeyCode = 0) {
    const extra = key === 'Enter' ? { text: '\r', unmodifiedText: '\r' } : {};
    await this.send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key,
      code,
      windowsVirtualKeyCode,
      nativeVirtualKeyCode: windowsVirtualKeyCode,
      ...extra,
    });
    await this.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key,
      code,
      windowsVirtualKeyCode,
      nativeVirtualKeyCode: windowsVirtualKeyCode,
    });
  }

  async wheel(x, y, deltaY) {
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseWheel',
      x,
      y,
      deltaX: 0,
      deltaY,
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

const launchBrowser = async () => {
  const exe = findBrowserExecutable();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'seg7-cdp-'));
  const args = [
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
  ];

  const proc = spawn(exe, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  let stderrBuf = '';
  const debugPort = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Browser did not expose DevTools port in time.\nStderr:\n${stderrBuf}`));
    }, 15000);

    const onData = (chunk) => {
      stderrBuf += chunk.toString();
      const match = stderrBuf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (match) {
        clearTimeout(timer);
        proc.stderr.off('data', onData);
        resolve(Number(match[1]));
      }
    };

    proc.stderr.on('data', onData);
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Browser exited early with code ${code}.\nStderr:\n${stderrBuf}`));
    });
  });

  const listRes = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
  const targets = await listRes.json();
  let pageTarget = targets.find((t) => t.type === 'page');
  if (!pageTarget) {
    const newRes = await fetch(`http://127.0.0.1:${debugPort}/json/new?about:blank`, {
      method: 'PUT',
    });
    pageTarget = await newRes.json();
  }
  if (!pageTarget?.webSocketDebuggerUrl) {
    throw new Error('Could not obtain CDP page WebSocket URL');
  }

  const cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('DOM.enable');

  return {
    cdp,
    cleanup: async () => {
      await cdp.close();
      killProcessTree(proc);
      await sleep(150);
      try {
        fs.rmSync(userDataDir, { recursive: true, force: true });
      } catch {
        // ignore Windows file lock races on cleanup
      }
    },
  };
};

const startServer = async () => {
  const port = await getFreePort();
  const proc = spawn(process.execPath, ['server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let logs = '';
  proc.stdout.on('data', (d) => {
    logs += d.toString();
  });
  proc.stderr.on('data', (d) => {
    logs += d.toString();
  });
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await waitForHttpReady(`${baseUrl}/`, 10000);
  } catch (err) {
    killProcessTree(proc);
    throw new Error(`${err.message}\nServer logs:\n${logs}`);
  }
  return {
    baseUrl,
    cleanup: () => killProcessTree(proc),
  };
};

const rectsOverlap = (a, b, pad = 0) =>
  a.left < b.right - pad &&
  a.right > b.left + pad &&
  a.top < b.bottom - pad &&
  a.bottom > b.top + pad;

const waitForViewReady = async (cdp, readyExpr, label) => {
  await cdp.waitUntil(() => cdp.eval(readyExpr), 8000, 60, label);
  await cdp.waitUntil(
    () =>
      cdp.eval(`(() => {
        const loader = document.getElementById('site-loader');
        if (!loader) return true;
        const st = getComputedStyle(loader);
        return (
          loader.classList.contains('leave') ||
          st.display === 'none' ||
          st.pointerEvents === 'none' ||
          Number(st.opacity) === 0
        );
      })()`),
    4000,
    60,
    'initial loader dismissal'
  );
  await cdp.eval(`document.fonts?.ready?.then(() => true) ?? true`);
  await sleep(140);
};

const assertNoBrokenImages = async (cdp, contextLabel) => {
  const imgs = await cdp.eval(`(async () => {
    const all = Array.from(document.querySelectorAll('img'));
    await Promise.all(
      all.map((img) => {
        if (img.complete) return null;
        return new Promise((res) => {
          const t = setTimeout(res, 2500);
          img.addEventListener('load', () => { clearTimeout(t); res(); }, { once: true });
          img.addEventListener('error', () => { clearTimeout(t); res(); }, { once: true });
        });
      })
    );
    return all.map((img) => ({
      src: img.getAttribute('src') || '',
      cls: img.className || '',
      complete: img.complete,
      naturalWidth: img.naturalWidth,
    }));
  })()`);
  const broken = imgs.filter((i) => !i.complete || i.naturalWidth === 0);
  assert.equal(broken.length, 0, `${contextLabel}: broken images found: ${JSON.stringify(broken)}`);
};

const assertGlobalInvariants = async (cdp, label, maskedSelectors = []) => {
  const info = await cdp.eval(`(() => {
    const ox = (el) => (el ? getComputedStyle(el).overflowX : null);
    const footer = document.querySelector('footer.footer');
    const header = document.querySelector('header.site-header, header');
    const hero = document.querySelector('#app .wk-hero, #app .pg-hero, #app .cs-head, #app .iw');
    const hRect = header ? header.getBoundingClientRect() : null;
    const heroRect = hero ? hero.getBoundingClientRect() : null;
    const masked = (${JSON.stringify(maskedSelectors)}).flatMap((sel) =>
      Array.from(document.querySelectorAll(sel)).map((el) => ({
        sel,
        isDarkBand: el.classList.contains('pg-dark'),
        bg: getComputedStyle(el).backgroundColor,
        zIndex: parseInt(getComputedStyle(el).zIndex, 10) || 0,
      }))
    );
    return {
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      htmlOx: ox(document.documentElement),
      bodyOx: ox(document.body),
      appOx: ox(document.getElementById('app')),
      footerOx: ox(footer),
      footerBg: footer ? getComputedStyle(footer).backgroundColor : null,
      headerBottom: hRect ? hRect.bottom : 0,
      heroTop: heroRect ? heroRect.top : null,
      masked,
    };
  })()`);

  assert.ok(
    info.scrollWidth <= info.clientWidth,
    `${label}: horizontal overflow (scrollWidth=${info.scrollWidth} > clientWidth=${info.clientWidth})`
  );
  for (const [elName, val] of [
    ['html', info.htmlOx],
    ['body', info.bodyOx],
    ['#app', info.appOx],
    ['footer.footer', info.footerOx],
  ]) {
    assert.equal(val, 'clip', `${label}: ${elName} overflow-x must be "clip", got "${val}"`);
  }
  assert.equal(
    info.footerBg,
    'rgb(16, 17, 15)',
    `${label}: footer.footer background must be rgb(16, 17, 15), got "${info.footerBg}"`
  );
  for (const m of info.masked) {
    const validBg = m.isDarkBand
      ? m.bg === 'rgb(16, 17, 15)' || m.bg === 'rgb(10, 11, 9)'
      : m.bg === 'rgb(16, 17, 15)';
    assert.ok(
      validBg,
      `${label}: masked section "${m.sel}" must have opaque dark rail-mask background (${m.isDarkBand ? 'rgb(16, 17, 15) or rgb(10, 11, 9)' : 'rgb(16, 17, 15)'}), got "${m.bg}"`
    );
  }
  if (info.heroTop !== null) {
    assert.ok(
      info.heroTop >= 0,
      `${label}: top hero container has negative top (${info.heroTop})`
    );
  }
};

const verifyWorkRoute = async (cdp, baseUrl, { isMobile }, errorTracker) => {
  errorTracker.reset();
  await cdp.navigate(`${baseUrl}/work`);
  await waitForViewReady(
    cdp,
    `Boolean(document.querySelector('#archive-filter-group .tab') && document.querySelector('#archive-grid .pg-card'))`,
    `${isMobile ? 'Mobile' : 'Desktop'} /work ready`
  );

  await assertGlobalInvariants(cdp, `${isMobile ? 'Mobile' : 'Desktop'} /work`, ['.wk-sec']);
  await assertNoBrokenImages(cdp, `${isMobile ? 'Mobile' : 'Desktop'} /work`);

  const gridInfo = await cdp.eval(`(() => {
    const grid = document.getElementById('archive-grid');
    const sec = document.querySelector('.wk-sec');
    const footer = document.querySelector('footer.footer');
    const st = getComputedStyle(grid);
    const cols = st.gridTemplateColumns.trim().split(/\\s+/).length;
    const cards = Array.from(grid.querySelectorAll('.pg-card')).map((c, idx) => {
      const r = c.getBoundingClientRect();
      const cst = getComputedStyle(c);
      const ov = c.querySelector('.ov');
      const ovt = c.querySelector('.ov-t');
      const go = c.querySelector('.go');
      const tag = c.querySelector('.tag-live');
      const m = cst.transform && cst.transform !== 'none' ? new DOMMatrixReadOnly(cst.transform) : null;
      return {
        idx,
        href: c.getAttribute('href'),
        hasLow: c.classList.contains('low'),
        rect: { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height },
        ty: m ? m.m42 : 0,
        ovOpacity: ov ? parseFloat(getComputedStyle(ov).opacity) : 0,
        ovtRect: ovt ? ovt.getBoundingClientRect().toJSON() : null,
        goOpacity: go ? parseFloat(getComputedStyle(go).opacity) : 0,
        goRect: go ? go.getBoundingClientRect().toJSON() : null,
        tagRect: tag ? tag.getBoundingClientRect().toJSON() : null,
      };
    });
    return {
      cols,
      count: cards.length,
      cards,
      secBottom: sec ? sec.getBoundingClientRect().bottom + scrollY : 0,
      footerTop: footer ? footer.getBoundingClientRect().top + scrollY : 0,
    };
  })()`);

  assert.equal(gridInfo.count, PROJECTS.length, `/work expected ${PROJECTS.length} cards`);

  if (!isMobile) {
    assert.equal(gridInfo.cols, 2, `/work desktop .wk-grid must have 2 columns, got ${gridInfo.cols}`);
    for (const c of gridInfo.cards) {
      assert.equal(
        c.hasLow,
        c.idx % 2 === 1,
        `/work desktop card[${c.idx}] .low expected ${c.idx % 2 === 1}, got ${c.hasLow}`
      );
    }
    assert.ok(
      gridInfo.cards[1].ty >= 60 && gridInfo.cards[1].rect.top - gridInfo.cards[0].rect.top >= 60,
      `/work desktop right-column .pg-card.low must stagger downward (ty=${gridInfo.cards[1].ty}, dy=${gridInfo.cards[1].rect.top - gridInfo.cards[0].rect.top})`
    );
    assert.ok(
      gridInfo.secBottom <= gridInfo.footerTop + 2,
      `/work desktop .wk-sec (bottom=${gridInfo.secBottom}) overlaps footer (top=${gridInfo.footerTop})`
    );
  } else {
    assert.equal(gridInfo.cols, 1, `/work mobile .wk-grid must collapse to 1 column, got ${gridInfo.cols}`);
    for (const c of gridInfo.cards.slice(0, 5)) {
      assert.ok(
        Math.abs(c.ty) <= 1,
        `/work mobile card[${c.idx}] must not stagger vertically, got translateY=${c.ty}`
      );
      assert.ok(c.ovOpacity >= 0.9, `/work mobile card[${c.idx}] .ov title overlay must stay visible (opacity=${c.ovOpacity})`);
      assert.ok(c.goOpacity >= 0.9, `/work mobile card[${c.idx}] .go arrow must stay visible (opacity=${c.goOpacity})`);
      if (c.ovtRect && c.goRect) {
        assert.equal(
          rectsOverlap(c.ovtRect, c.goRect, 1),
          false,
          `/work mobile card[${c.idx}] .ov-t overlaps .go`
        );
      }
      if (c.ovtRect && c.tagRect) {
        assert.equal(
          rectsOverlap(c.ovtRect, c.tagRect, 1),
          false,
          `/work mobile card[${c.idx}] .ov-t overlaps .tag-live`
        );
      }
      if (c.goRect && c.tagRect) {
        assert.equal(
          rectsOverlap(c.goRect, c.tagRect, 1),
          false,
          `/work mobile card[${c.idx}] .go overlaps .tag-live`
        );
      }
    }
  }

  // Test filter tabs & .low recomputation
  for (const cat of ['AI / ML', 'Backend', 'All']) {
    const expectedCount = countProjectsByCategory(cat);
    const tabCoords = await cdp.eval(`(() => {
      const cat = ${JSON.stringify(cat)};
      const btn = Array.from(document.querySelectorAll('#archive-filter-group .tab')).find(
        (b) => b.getAttribute('data-filter') === cat
      );
      btn.scrollIntoView({ behavior: 'instant', block: 'center' });
      const r = btn.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    await sleep(60);
    if (isMobile) await cdp.tapTouch(tabCoords.x, tabCoords.y);
    else await cdp.clickMouse(tabCoords.x, tabCoords.y);
    await sleep(100);

    const afterFilter = await cdp.eval(`(() => {
      const tabs = Array.from(document.querySelectorAll('#archive-filter-group .tab')).map((b) => ({
        filter: b.getAttribute('data-filter'),
        pressed: b.getAttribute('aria-pressed'),
      }));
      const cards = Array.from(document.querySelectorAll('#archive-grid .pg-card')).map((c, idx) => {
        const cst = getComputedStyle(c);
        const m = cst.transform && cst.transform !== 'none' ? new DOMMatrixReadOnly(cst.transform) : null;
        return {
          idx,
          hasLow: c.classList.contains('low'),
          ty: m ? m.m42 : 0,
          top: c.getBoundingClientRect().top,
        };
      });
      return {
        tabs,
        cards,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      };
    })()`);

    assert.equal(afterFilter.cards.length, expectedCount, `/work filter "${cat}" expected ${expectedCount} cards`);
    assert.ok(afterFilter.scrollWidth <= afterFilter.clientWidth, `/work filter "${cat}" caused horizontal overflow`);
    for (const t of afterFilter.tabs) {
      assert.equal(t.pressed, t.filter === cat ? 'true' : 'false', `/work tab "${t.filter}" aria-pressed mismatch`);
    }
    for (const c of afterFilter.cards) {
      assert.equal(
        c.hasLow,
        c.idx % 2 === 1,
        `/work filter "${cat}" card[${c.idx}] .low recomputation failed`
      );
    }
    if (!isMobile && afterFilter.cards.length >= 2) {
      assert.ok(
        afterFilter.cards[1].ty >= 60 && afterFilter.cards[1].top - afterFilter.cards[0].top >= 60,
        `/work desktop filter "${cat}" right-column .low must stagger downward`
      );
    }
  }

  errorTracker.assertClean(`${isMobile ? 'Mobile' : 'Desktop'} /work`);
};

const verifyCaseStudyRoute = async (cdp, baseUrl, { isMobile }, errorTracker) => {
  const firstProj = PROJECTS[0];
  const nextProj = PROJECTS[1];

  errorTracker.reset();
  await cdp.navigate(`${baseUrl}/work/${firstProj.slug}`);
  await waitForViewReady(
    cdp,
    `Boolean(document.querySelector('article.cs .cs-facts') && document.querySelector('.shots-slide') && document.querySelector('.cs-next'))`,
    `${isMobile ? 'Mobile' : 'Desktop'} /work/${firstProj.slug} ready`
  );

  await assertGlobalInvariants(
    cdp,
    `${isMobile ? 'Mobile' : 'Desktop'} /work/${firstProj.slug}`,
    ['.cs-hero', '.cs-problem.x', '.cs-sec.x', '.cs-related.x', '.cs-next.x']
  );
  await assertNoBrokenImages(cdp, `${isMobile ? 'Mobile' : 'Desktop'} /work/${firstProj.slug}`);

  const csMetrics = await cdp.eval(`(() => {
    const cs = document.querySelector('article.cs');
    const facts = cs?.querySelector('.cs-facts');
    const factsCols = facts ? getComputedStyle(facts).gridTemplateColumns.trim().split(/\\s+/).length : 0;
    const solveL = cs?.querySelector('.cs-solve-l');
    const solveLPos = solveL ? getComputedStyle(solveL).position : '';
    const clientW = document.documentElement.clientWidth;
    const xSections = ['.cs-problem.x', '.cs-sec.x', '.cs-related.x', '.cs-next.x'].flatMap((sel) =>
      Array.from(cs.querySelectorAll(sel)).map((el) => {
        const r = el.getBoundingClientRect();
        return {
          sel,
          isDirectChild: el.parentElement === cs,
          left: r.left,
          width: r.width,
          clientW,
          bg: getComputedStyle(el).backgroundColor,
        };
      })
    );
    const nextEl = cs?.querySelector('.cs-next');
    const nextImg = nextEl?.querySelector('.cs-next-img img');
    return {
      hasTopbar: Boolean(cs?.querySelector('.case-topbar')),
      factsCols,
      solveLPos,
      xSections,
      nextHref: nextEl?.getAttribute('href') || '',
      nextTitle: (nextEl?.querySelector('.cs-next-t')?.textContent || '').trim(),
      nextSub: (nextEl?.querySelector('.cs-next-d')?.textContent || '').trim(),
      nextImgLoaded: Boolean(nextImg && nextImg.complete && nextImg.naturalWidth > 0),
    };
  })()`);

  assert.ok(csMetrics.hasTopbar, '/work/:slug missing .case-topbar');
  if (!isMobile) {
    assert.equal(csMetrics.factsCols, 5, `/work/:slug desktop .cs-facts must be 5 columns, got ${csMetrics.factsCols}`);
    assert.equal(csMetrics.solveLPos, 'sticky', `/work/:slug desktop .cs-solve-l must be position: sticky`);
  } else {
    assert.ok(csMetrics.factsCols < 5, `/work/:slug mobile .cs-facts must collapse (<5 cols), got ${csMetrics.factsCols}`);
  }

  for (const sec of csMetrics.xSections) {
    assert.ok(sec.isDirectChild, `/work/:slug "${sec.sel}" must be a direct child of <article class="cs">`);
    assert.ok(
      Math.abs(sec.left) <= 2 && sec.width >= sec.clientW - 2,
      `/work/:slug "${sec.sel}" crosshairs misaligned: left=${sec.left}, width=${sec.width}, clientW=${sec.clientW}`
    );
    assert.equal(sec.bg, 'rgb(16, 17, 15)', `/work/:slug "${sec.sel}" must mask rails with rgb(16, 17, 15)`);
  }

  assert.equal(csMetrics.nextHref, `/work/${nextProj.slug}`);
  assert.ok(csMetrics.nextTitle.length > 0 && csMetrics.nextSub.length > 0, '.cs-next missing title or subtitle');
  assert.ok(csMetrics.nextImgLoaded, '.cs-next-img thumbnail failed to load');

  // Native <dialog id="lightbox-modal" class="slb"> tests
  const slidePos = await cdp.eval(`(() => {
    const s = document.querySelector('.shots-slide');
    s.scrollIntoView({ behavior: 'instant', block: 'center' });
    const r = s.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  await sleep(80);
  if (isMobile) await cdp.tapTouch(slidePos.x, slidePos.y);
  else await cdp.clickMouse(slidePos.x, slidePos.y);

  const lbOpen = await cdp.waitUntil(
    () =>
      cdp.eval(`(() => {
        const m = document.getElementById('lightbox-modal');
        if (!m || m.tagName !== 'DIALOG' || !m.open) return null;
        return {
          open: m.open,
          hasSlb: m.classList.contains('slb'),
          htmlSlbOpen: document.documentElement.classList.contains('slb-open'),
          countText: (m.querySelector('.slb-count')?.textContent || '').replace(/\\s+/g, ' ').trim(),
          slideCount: m.querySelectorAll('.slb-slide').length,
        };
      })()`),
    2500,
    50,
    'lightbox dialog open'
  );
  assert.equal(lbOpen.open, true);
  assert.equal(lbOpen.hasSlb, true);
  assert.equal(lbOpen.htmlSlbOpen, true);
  assert.match(lbOpen.countText, /^01\s*\/\s*0?\d+/);
  assert.equal(lbOpen.slideCount, firstProj.slides.length);

  if (!isMobile) {
    // Verify wheel smooth-scroll is blocked while slb-open is active
    const scrollBefore = await cdp.eval(`window.scrollY`);
    await cdp.wheel(400, 400, 320);
    await sleep(140);
    const scrollAfter = await cdp.eval(`window.scrollY`);
    assert.equal(scrollAfter, scrollBefore, 'Smooth scroll must stay blocked while lightbox is open');
  }

  // Next button
  const nextBtnPos = await cdp.eval(`(() => {
    const r = document.getElementById('slb-next').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  if (isMobile) await cdp.tapTouch(nextBtnPos.x, nextBtnPos.y);
  else await cdp.clickMouse(nextBtnPos.x, nextBtnPos.y);
  await sleep(100);
  assert.match(
    await cdp.eval(`(document.querySelector('#lightbox-modal .slb-count')?.textContent || '').replace(/\\s+/g, ' ').trim()`),
    /^02\s*\//
  );

  // Prev button
  const prevBtnPos = await cdp.eval(`(() => {
    const r = document.getElementById('slb-prev').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  if (isMobile) await cdp.tapTouch(prevBtnPos.x, prevBtnPos.y);
  else await cdp.clickMouse(prevBtnPos.x, prevBtnPos.y);
  await sleep(100);
  assert.match(
    await cdp.eval(`(document.querySelector('#lightbox-modal .slb-count')?.textContent || '').replace(/\\s+/g, ' ').trim()`),
    /^01\s*\//
  );

  if (!isMobile) {
    // Keyboard ArrowRight -> ArrowLeft -> Escape
    await cdp.pressKey('ArrowRight', 'ArrowRight', 39);
    await sleep(80);
    assert.match(
      await cdp.eval(`(document.querySelector('#lightbox-modal .slb-count')?.textContent || '').replace(/\\s+/g, ' ').trim()`),
      /^02\s*\//
    );
    await cdp.pressKey('ArrowLeft', 'ArrowLeft', 37);
    await sleep(80);
    assert.match(
      await cdp.eval(`(document.querySelector('#lightbox-modal .slb-count')?.textContent || '').replace(/\\s+/g, ' ').trim()`),
      /^01\s*\//
    );
    await cdp.pressKey('Escape', 'Escape', 27);
    await cdp.waitUntil(
      () => cdp.eval(`!document.getElementById('lightbox-modal')?.open && !document.documentElement.classList.contains('slb-open')`),
      2000,
      40,
      'Escape close lightbox'
    );

    // Re-open & close via #slb-close
    await cdp.clickMouse(slidePos.x, slidePos.y);
    await cdp.waitUntil(() => cdp.eval(`Boolean(document.getElementById('lightbox-modal')?.open)`), 2000, 40, 'reopen lightbox');
    const closePos = await cdp.eval(`(() => {
      const r = document.getElementById('slb-close').getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    await cdp.clickMouse(closePos.x, closePos.y);
    await cdp.waitUntil(
      () => cdp.eval(`!document.getElementById('lightbox-modal')?.open && !document.documentElement.classList.contains('slb-open')`),
      2000,
      40,
      '#slb-close close lightbox'
    );

    // Re-open & close via backdrop click (outer margin inside .slb-vp outside slide content/buttons)
    await cdp.clickMouse(slidePos.x, slidePos.y);
    await cdp.waitUntil(() => cdp.eval(`Boolean(document.getElementById('lightbox-modal')?.open)`), 2000, 40, 'reopen lightbox for backdrop');
    const backdropPoint = await cdp.eval(`(() => {
      const m = document.getElementById('lightbox-modal');
      const r = m.getBoundingClientRect();
      return { x: r.left + 12, y: r.top + r.height * 0.88 };
    })()`);
    await cdp.clickMouse(backdropPoint.x, backdropPoint.y);
    await cdp.waitUntil(
      () => cdp.eval(`!document.getElementById('lightbox-modal')?.open && !document.documentElement.classList.contains('slb-open')`),
      2000,
      40,
      'backdrop click close lightbox'
    );
  } else {
    // Mobile close via #slb-close
    const closePos = await cdp.eval(`(() => {
      const r = document.getElementById('slb-close').getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    await cdp.tapTouch(closePos.x, closePos.y);
    await cdp.waitUntil(
      () => cdp.eval(`!document.getElementById('lightbox-modal')?.open && !document.documentElement.classList.contains('slb-open')`),
      2000,
      40,
      'mobile close lightbox'
    );
  }

  // Click .cs-next banner -> SPA-navigates to next case study
  const nextBannerPos = await cdp.eval(`(() => {
    const a = document.querySelector('.cs-next');
    a.scrollIntoView({ behavior: 'instant', block: 'center' });
    const r = a.getBoundingClientRect();
    return { x: r.left + r.width * 0.4, y: r.top + r.height * 0.5 };
  })()`);
  await sleep(80);
  if (isMobile) await cdp.tapTouch(nextBannerPos.x, nextBannerPos.y);
  else await cdp.clickMouse(nextBannerPos.x, nextBannerPos.y);

  await cdp.waitUntil(
    () => cdp.eval(`location.pathname === ${JSON.stringify(`/work/${nextProj.slug}`)}`),
    4000,
    50,
    `.cs-next navigation to /work/${nextProj.slug}`
  );
  await waitForViewReady(cdp, `Boolean(document.querySelector('article.cs h1'))`, 'next case study ready');
  errorTracker.assertClean(`${isMobile ? 'Mobile' : 'Desktop'} /work/${firstProj.slug}`);
};

const verifyCapabilitiesRoute = async (cdp, baseUrl, { isMobile }, errorTracker) => {
  errorTracker.reset();
  await cdp.navigate(`${baseUrl}/capabilities`);
  await waitForViewReady(
    cdp,
    `Boolean(document.querySelector('.page-hero__split') && document.querySelector('.cap-list .cp-row.cap-row'))`,
    `${isMobile ? 'Mobile' : 'Desktop'} /capabilities ready`
  );

  await assertGlobalInvariants(cdp, `${isMobile ? 'Mobile' : 'Desktop'} /capabilities`, ['.pg-sec']);
  await assertNoBrokenImages(cdp, `${isMobile ? 'Mobile' : 'Desktop'} /capabilities`);

  const capInfo = await cdp.eval(`(() => {
    const h1Svg = document.querySelector('h1 .glyph-inline svg');
    const rows = Array.from(document.querySelectorAll('.cap-list .cp-row.cap-row')).map((row, idx) => {
      const fig = row.querySelector('.cp-img');
      const txt = row.querySelector('.cp-txt');
      const img = fig?.querySelector('img');
      const figR = fig?.getBoundingClientRect();
      const txtR = txt?.getBoundingClientRect();
      const figSt = fig ? getComputedStyle(fig) : null;
      const imgSt = img ? getComputedStyle(img) : null;
      return {
        idx,
        figBg: figSt?.backgroundColor || '',
        figOrder: figSt?.order || '',
        figRect: figR ? { left: figR.left, right: figR.right, top: figR.top, bottom: figR.bottom, width: figR.width, height: figR.height } : null,
        txtRect: txtR ? { left: txtR.left, right: txtR.right, top: txtR.top, bottom: txtR.bottom } : null,
        imgSrc: img?.getAttribute('src') || '',
        imgNatW: img?.naturalWidth || 0,
        imgBlend: imgSt?.mixBlendMode || '',
        hasTitle: Boolean(row.querySelector('.cap-row__title')),
        hasDesc: Boolean(row.querySelector('.cap-row__desc')),
        hasSeen: Boolean(row.querySelector('.cap-row__seen')),
      };
    });
    return {
      h1ViewBox: h1Svg?.getAttribute('viewBox') || '',
      h1Paths: h1Svg?.querySelectorAll('path').length || 0,
      rows,
    };
  })()`);

  assert.equal(capInfo.h1ViewBox, '0 0 100 100');
  assert.equal(capInfo.h1Paths, 4);
  assert.equal(capInfo.rows.length, CAPABILITIES.length);

  for (const r of capInfo.rows) {
    assert.ok(r.hasTitle && r.hasDesc && r.hasSeen, `/capabilities row[${r.idx}] missing legacy selector`);
    assert.equal(r.figBg, 'rgb(199, 255, 62)', `/capabilities row[${r.idx}] .cp-img must have lime #c7ff3e bg`);
    assert.ok(
      Math.abs(r.figRect.width - r.figRect.height) <= 3,
      `/capabilities row[${r.idx}] .cp-img must be 1:1 square (${r.figRect.width}x${r.figRect.height})`
    );
    assert.match(r.imgSrc, /\/assets\/capability_builder\.png$/);
    assert.ok(r.imgNatW > 0, `/capabilities row[${r.idx}] image naturalWidth === 0`);
    assert.equal(r.imgBlend, 'normal', `/capabilities row[${r.idx}] image mix-blend-mode must be normal`);

    if (!isMobile) {
      if (r.idx % 2 === 1) {
        assert.equal(r.figOrder, '2', `/capabilities desktop even row[${r.idx}] .cp-img order must be 2`);
        assert.ok(
          r.figRect.left > r.txtRect.left,
          `/capabilities desktop even row[${r.idx}] .cp-img must be on the right of .cp-txt`
        );
      } else {
        assert.ok(
          r.figRect.left < r.txtRect.left,
          `/capabilities desktop odd row[${r.idx}] .cp-img must be on the left of .cp-txt`
        );
      }
    } else {
      assert.ok(
        r.figRect.bottom <= r.txtRect.top + 4,
        `/capabilities mobile row[${r.idx}] .cp-img must stack above .cp-txt`
      );
    }
  }

  errorTracker.assertClean(`${isMobile ? 'Mobile' : 'Desktop'} /capabilities`);
};

const verifyAboutRoute = async (cdp, baseUrl, { isMobile }, errorTracker) => {
  errorTracker.reset();
  await cdp.navigate(`${baseUrl}/about`);
  await waitForViewReady(
    cdp,
    `Boolean(document.querySelector('.ab-intro.about-page-intro') && document.querySelector('.ab-fig.about-page-portrait img'))`,
    `${isMobile ? 'Mobile' : 'Desktop'} /about ready`
  );

  await assertGlobalInvariants(cdp, `${isMobile ? 'Mobile' : 'Desktop'} /about`, ['.pg-sec']);
  await assertNoBrokenImages(cdp, `${isMobile ? 'Mobile' : 'Desktop'} /about`);

  const aboutInfo = await cdp.eval(`(() => {
    const fig = document.querySelector('.ab-fig.about-page-portrait');
    const figSt = fig ? getComputedStyle(fig) : null;
    const figR = fig?.getBoundingClientRect();
    const img = fig?.querySelector('img');
    const imgSt = img ? getComputedStyle(img) : null;
    const chapters = Array.from(document.querySelectorAll('.ab-ch .timeline-row')).map((li) => {
      const st = getComputedStyle(li);
      return {
        bt: parseFloat(st.borderTopWidth) || 0,
        bb: parseFloat(st.borderBottomWidth) || 0,
      };
    });
    const sk = document.querySelector('.ab-sk');
    const skCols = sk ? getComputedStyle(sk).gridTemplateColumns.trim().split(/\\s+/).length : 0;
    const toolboxCards = document.querySelectorAll('.ab-sk .toolbox-card').length;
    const tools = Array.from(document.querySelectorAll('.ab-sk .tb-i')).map((el) => {
      const nameEl = el.querySelector('.tb-name');
      const tipEl = el.querySelector('.tb-tip');
      const srEl = el.querySelector('.sr-only');
      return {
        text: (nameEl?.textContent || srEl?.textContent || tipEl?.textContent || '').trim(),
        nameVisible: nameEl ? getComputedStyle(nameEl).display !== 'none' : false,
      };
    });
    const ind = document.querySelector('.ab-ind');
    const indSeps = Array.from(ind?.querySelectorAll('i') || []).map((i) => (i.textContent || '').trim());
    return {
      figPos: figSt?.position || '',
      figBg: figSt?.backgroundColor || '',
      figW: figR?.width || 0,
      figH: figR?.height || 0,
      imgNatW: img?.naturalWidth || 0,
      imgBlend: imgSt?.mixBlendMode || '',
      hasCopy: Boolean(document.querySelector('.about-editorial__copy')),
      chapters,
      skCols,
      toolboxCards,
      tools,
      indText: (ind?.textContent || '').trim(),
      indSeps,
    };
  })()`);

  assert.ok(aboutInfo.hasCopy);
  assert.equal(aboutInfo.figBg, 'rgb(199, 255, 62)', '/about .ab-fig must have lime #c7ff3e bg');
  assert.ok(Math.abs(aboutInfo.figW - aboutInfo.figH) <= 3, `/about .ab-fig must be 1:1 (${aboutInfo.figW}x${aboutInfo.figH})`);
  assert.ok(aboutInfo.imgNatW > 0, '/about portrait naturalWidth === 0');
  assert.equal(aboutInfo.imgBlend, 'normal', '/about portrait mix-blend-mode must be normal');
  assert.ok(aboutInfo.chapters.length >= 4, '/about expected >= 4 .ab-ch .timeline-row chapters');
  assert.ok(
    aboutInfo.chapters.every((c) => c.bt >= 1 || c.bb >= 1),
    '/about .ab-ch .timeline-row items must have hairline border separators'
  );
  assert.ok(aboutInfo.toolboxCards >= 6, `/about expected >= 6 .toolbox-card groups, got ${aboutInfo.toolboxCards}`);
  assert.ok(aboutInfo.tools.length >= 20 && aboutInfo.tools.every((t) => t.text.length > 0), '/about tools must have accessible labels');
  assert.ok(aboutInfo.indText.length > 0 && aboutInfo.indSeps.length >= 4 && aboutInfo.indSeps.every((s) => s === '/'), '/about .ab-ind must render / separators');

  if (!isMobile) {
    assert.equal(aboutInfo.figPos, 'sticky', '/about desktop .ab-fig must be position: sticky');
    assert.equal(aboutInfo.skCols, 4, `/about desktop .ab-sk must be 4 columns, got ${aboutInfo.skCols}`);

    // Verify .ab-fig actually stays pinned during scroll inside .ab-intro
    const stickyBounds = await cdp.eval(`(() => {
      const intro = document.querySelector('.ab-intro');
      const fig = document.querySelector('.ab-fig');
      const ir = intro.getBoundingClientRect();
      const fr = fig.getBoundingClientRect();
      const topPx = parseFloat(getComputedStyle(fig).top) || 110;
      const travel = Math.max(0, ir.height - fr.height);
      return { introDocTop: ir.top + scrollY, topPx, travel };
    })()`);
    assert.ok(stickyBounds.travel > 20, `/about desktop .ab-intro must be taller than .ab-fig for sticky travel (${stickyBounds.travel}px)`);
    const scrollTarget = stickyBounds.introDocTop - stickyBounds.topPx + stickyBounds.travel * 0.5;
    await cdp.eval(`window.scrollTo(0, ${scrollTarget.toFixed(1)})`);
    await sleep(100);
    const pinnedState = await cdp.eval(`({
      introTop: document.querySelector('.ab-intro').getBoundingClientRect().top,
      figTop: document.querySelector('.ab-fig').getBoundingClientRect().top,
    })`);
    assert.ok(
      Math.abs(pinnedState.figTop - stickyBounds.topPx) <= 4 && pinnedState.figTop > pinnedState.introTop + 10,
      `/about desktop .ab-fig failed to stay pinned while scrolling (figTop=${pinnedState.figTop}, introTop=${pinnedState.introTop}, expected ~${stickyBounds.topPx})`
    );
    await cdp.eval(`window.scrollTo(0, 0)`);
    await sleep(60);

    // Focus/hover .tb-i reveals .tb-tip on desktop
    const toolPos = await cdp.eval(`(() => {
      const el = document.querySelector('.ab-sk .tb-i');
      el.scrollIntoView({ behavior: 'instant', block: 'center' });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    await sleep(60);
    await cdp.moveMouse(toolPos.x, toolPos.y);
    await cdp.waitUntil(
      () =>
        cdp.eval(`(() => {
          const tip = document.querySelector('.ab-sk .tb-i .tb-tip');
          return tip ? parseFloat(getComputedStyle(tip).opacity) >= 0.9 : true;
        })()`),
      1500,
      40,
      '.tb-tip reveal on hover'
    );
  } else {
    assert.equal(aboutInfo.figPos, 'static', '/about mobile .ab-fig must be position: static');
    assert.ok(aboutInfo.skCols <= 2, `/about mobile .ab-sk must collapse (<= 2 cols), got ${aboutInfo.skCols}`);
    assert.ok(
      aboutInfo.tools.every((t) => t.nameVisible),
      '/about mobile .tb-name labels must be visibly rendered'
    );
  }

  errorTracker.assertClean(`${isMobile ? 'Mobile' : 'Desktop'} /about`);
};

const verifyLabsRoutes = async (cdp, baseUrl, { isMobile }, errorTracker) => {
  // /labs
  errorTracker.reset();
  await cdp.navigate(`${baseUrl}/labs`);
  await waitForViewReady(
    cdp,
    `Boolean(document.querySelector('#app .lx-card') && document.querySelector('.lab-hero'))`,
    `${isMobile ? 'Mobile' : 'Desktop'} /labs ready`
  );
  await assertGlobalInvariants(cdp, `${isMobile ? 'Mobile' : 'Desktop'} /labs`, ['.labs.x']);
  await assertNoBrokenImages(cdp, `${isMobile ? 'Mobile' : 'Desktop'} /labs`);

  const labsCount = await cdp.eval(`document.querySelectorAll('#app .lx-card').length`);
  assert.equal(labsCount, LABS.length, `/labs expected ${LABS.length} .lx-card items`);
  errorTracker.assertClean(`${isMobile ? 'Mobile' : 'Desktop'} /labs`);

  // /labs/:slug
  const targetLab = LABS[0];
  errorTracker.reset();
  await cdp.navigate(`${baseUrl}/labs/${targetLab.slug}`);
  await waitForViewReady(
    cdp,
    `Boolean(document.querySelector('.lab-head') && document.querySelector('.lab-facts') && document.querySelector('.lab-visual'))`,
    `${isMobile ? 'Mobile' : 'Desktop'} /labs/${targetLab.slug} ready`
  );
  await assertGlobalInvariants(
    cdp,
    `${isMobile ? 'Mobile' : 'Desktop'} /labs/${targetLab.slug}`,
    ['.cs-hero', '.lab-why.x', '.lab-inside.x', '.lab-sec.x']
  );
  await assertNoBrokenImages(cdp, `${isMobile ? 'Mobile' : 'Desktop'} /labs/${targetLab.slug}`);

  const labInfo = await cdp.eval(`(() => {
    const head = document.querySelector('.lab-head');
    const beforeSt = head ? getComputedStyle(head, '::before') : null;
    const facts = document.querySelector('.lab-facts');
    const factsCols = facts ? getComputedStyle(facts).gridTemplateColumns.trim().split(/\\s+/).length : 0;
    const factsText = (facts?.textContent || '').trim();
    const dashedBorders = ['.lab-why', '.lab-inside', '.lab-sec'].map((sel) => {
      const el = document.querySelector(sel);
      return {
        sel,
        exists: Boolean(el),
        borderTopStyle: el ? getComputedStyle(el).borderTopStyle : '',
      };
    });
    return {
      beforeBgImg: beforeSt?.backgroundImage || 'none',
      factsCols,
      factsText,
      hasArchTop: Boolean(document.querySelector('.lab-visual .arch-visual__top')),
      dashedBorders,
    };
  })()`);

  assert.notEqual(labInfo.beforeBgImg, 'none', '/labs/:slug .lab-head::before must have blueprint radial dot pattern');
  assert.equal(labInfo.factsText.includes('undefined'), false, `/labs/:slug .lab-facts must not contain "undefined": ${labInfo.factsText}`);
  assert.equal(labInfo.factsText.includes('null'), false, `/labs/:slug .lab-facts must not contain "null": ${labInfo.factsText}`);
  assert.ok(labInfo.hasArchTop, '/labs/:slug missing .lab-visual .arch-visual__top');
  if (!isMobile) {
    assert.equal(labInfo.factsCols, 5, `/labs/:slug desktop .lab-facts must have 5 columns, got ${labInfo.factsCols}`);
  } else {
    assert.ok(labInfo.factsCols < 5, `/labs/:slug mobile .lab-facts must collapse (< 5 cols), got ${labInfo.factsCols}`);
  }
  for (const b of labInfo.dashedBorders) {
    assert.ok(b.exists, `/labs/:slug missing ${b.sel}`);
    assert.equal(b.borderTopStyle, 'dashed', `/labs/:slug ${b.sel} borderTopStyle must be "dashed", got "${b.borderTopStyle}"`);
  }

  errorTracker.assertClean(`${isMobile ? 'Mobile' : 'Desktop'} /labs/${targetLab.slug}`);
};

const verifyInquireRoute = async (cdp, baseUrl, { isMobile }, errorTracker) => {
  errorTracker.reset();
  await cdp.navigate(`${baseUrl}/inquire`);
  await waitForViewReady(
    cdp,
    `Boolean(document.querySelector('#inquire-wizard .iw-form'))`,
    `${isMobile ? 'Mobile' : 'Desktop'} /inquire ready`
  );
  await assertGlobalInvariants(cdp, `${isMobile ? 'Mobile' : 'Desktop'} /inquire`);
  await assertNoBrokenImages(cdp, `${isMobile ? 'Mobile' : 'Desktop'} /inquire`);

  // Borderless .iw check
  const iwStyle = await cdp.eval(`(() => {
    const wiz = document.getElementById('inquire-wizard');
    const st = getComputedStyle(wiz);
    return {
      bg: st.backgroundColor,
      bw: parseFloat(st.borderTopWidth) || 0,
    };
  })()`);
  assert.equal(iwStyle.bw, 0, `/inquire #inquire-wizard must be borderless, got borderTopWidth=${iwStyle.bw}`);

  // Step 1: Select option via keyboard '1' on desktop (or tap on mobile), then advance to Step 2
  if (!isMobile) {
    await cdp.pressKey('1', 'Digit1', 49);
    await sleep(80);
    assert.equal(
      await cdp.eval(`document.querySelector('#inquire-wizard .iw-opt')?.getAttribute('aria-pressed')`),
      'true',
      '/inquire Step 1 key "1" must select first .iw-opt'
    );
    await cdp.eval(`document.getElementById('wizard-next')?.focus()`);
    await cdp.pressKey('Enter', 'Enter', 13);
  } else {
    const optPos = await cdp.eval(`(() => {
      const r = document.querySelector('#inquire-wizard .iw-opt').getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    await cdp.tapTouch(optPos.x, optPos.y);
    await sleep(80);
    const nextPos = await cdp.eval(`(() => {
      const r = document.getElementById('wizard-next').getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    await cdp.tapTouch(nextPos.x, nextPos.y);
  }

  await cdp.waitUntil(
    () => cdp.eval(`(document.querySelector('#inquire-wizard .iw-prog')?.textContent || '').includes('2')`),
    2000,
    40,
    'advance to Step 2'
  );

  // Step 2: Select second option, advance to Step 3
  if (!isMobile) {
    await cdp.pressKey('2', 'Digit2', 50);
    await sleep(80);
    assert.equal(
      await cdp.eval(`document.querySelectorAll('#inquire-wizard .iw-opt')[1]?.getAttribute('aria-pressed')`),
      'true',
      '/inquire Step 2 key "2" must select second .iw-opt'
    );
    await cdp.eval(`document.getElementById('wizard-next')?.focus()`);
    await cdp.pressKey('Enter', 'Enter', 13);
  } else {
    const optPos = await cdp.eval(`(() => {
      const r = document.querySelectorAll('#inquire-wizard .iw-opt')[1].getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    await cdp.tapTouch(optPos.x, optPos.y);
    await sleep(80);
    const nextPos = await cdp.eval(`(() => {
      const r = document.getElementById('wizard-next').getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    await cdp.tapTouch(nextPos.x, nextPos.y);
  }

  await cdp.waitUntil(
    () => cdp.eval(`Boolean(document.getElementById('inq-name') && document.getElementById('inq-email'))`),
    2000,
    40,
    'advance to Step 3'
  );

  // Step 3: Type into #inq-name, #inq-email, #inq-notes, then click timeline pill -> inputs must NOT wipe
  await cdp.eval(`(() => {
    const setVal = (id, v) => {
      const el = document.getElementById(id);
      el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    setVal('inq-name', 'Ada Lovelace');
    setVal('inq-email', 'invalid-email');
    setVal('inq-notes', 'Distributed Kafka telemetry');
  })()`);
  await sleep(60);

  const timelinePos = await cdp.eval(`(() => {
    const opt = document.querySelector('#inquire-wizard .iw-opt');
    opt.scrollIntoView({ behavior: 'instant', block: 'center' });
    const r = opt.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  await sleep(60);
  if (isMobile) await cdp.tapTouch(timelinePos.x, timelinePos.y);
  else await cdp.clickMouse(timelinePos.x, timelinePos.y);
  await sleep(80);

  const preserved = await cdp.eval(`({
    name: document.getElementById('inq-name')?.value,
    email: document.getElementById('inq-email')?.value,
    notes: document.getElementById('inq-notes')?.value,
    timelinePressed: document.querySelector('#inquire-wizard .iw-opt')?.getAttribute('aria-pressed'),
  })`);
  assert.equal(preserved.timelinePressed, 'true');
  assert.equal(preserved.name, 'Ada Lovelace', 'Clicking timeline pill wiped #inq-name');
  assert.equal(preserved.email, 'invalid-email', 'Clicking timeline pill wiped #inq-email');
  assert.equal(preserved.notes, 'Distributed Kafka telemetry', 'Clicking timeline pill wiped #inq-notes');

  // Validation on invalid email
  const step3NextPos = await cdp.eval(`(() => {
    const btn = document.getElementById('wizard-next') || document.querySelector('#inquire-wizard button[type="submit"]');
    btn.scrollIntoView({ behavior: 'instant', block: 'center' });
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  await sleep(60);
  if (isMobile) await cdp.tapTouch(step3NextPos.x, step3NextPos.y);
  else await cdp.clickMouse(step3NextPos.x, step3NextPos.y);
  await sleep(80);

  const errInvalidEmail = await cdp.eval(`({
    stillStep3: Boolean(document.getElementById('inq-email')),
    errText: (document.querySelector('#inquire-wizard .iw-err, #inquire-wizard .wizard-error')?.textContent || '').trim(),
  })`);
  assert.equal(errInvalidEmail.stillStep3, true, 'Invalid email must block advancing past Step 3');
  assert.ok(errInvalidEmail.errText.length > 0, 'Invalid email must render validation error message');

  // Validation on missing name
  await cdp.eval(`(() => {
    const setVal = (id, v) => {
      const el = document.getElementById(id);
      el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    setVal('inq-name', '');
    setVal('inq-email', 'ada@analytical.org');
  })()`);
  if (isMobile) await cdp.tapTouch(step3NextPos.x, step3NextPos.y);
  else await cdp.clickMouse(step3NextPos.x, step3NextPos.y);
  await sleep(80);
  assert.equal(
    await cdp.eval(`Boolean(document.getElementById('inq-name'))`),
    true,
    'Missing name must block advancing past Step 3'
  );

  // Fill valid name + email, focus #inq-name and press Enter -> must advance to Step 4 Review & Edit (NOT submit!)
  await cdp.eval(`(() => {
    const el = document.getElementById('inq-name');
    el.value = 'Ada Lovelace';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.focus();
  })()`);
  await sleep(40);
  await cdp.pressKey('Enter', 'Enter', 13);

  const step4State = await cdp.waitUntil(
    () =>
      cdp.eval(`(() => {
        const submit = document.getElementById('wizard-submit');
        const sum = document.querySelector('#inquire-wizard .iw-sum');
        if (!submit || !sum) return null;
        return {
          sumText: (sum.textContent || '').replace(/\\s+/g, ' ').trim(),
          editCount: document.querySelectorAll('#inquire-wizard .iw-edit').length,
          submittedYet: Boolean(document.getElementById('copy-brief-btn')),
        };
      })()`),
    2000,
    40,
    'Step 4 Review & Edit'
  );
  assert.equal(step4State.submittedYet, false, 'Enter in #inq-name must NOT skip Step 4 Review & Edit');
  assert.match(step4State.sumText, /Ada Lovelace/);
  assert.match(step4State.sumText, /ada@analytical\.org/);
  assert.ok(step4State.editCount >= 3, `Expected .iw-edit buttons on Step 4, got ${step4State.editCount}`);

  // Click .iw-edit targeting Step 3 -> verify values preserved, update notes, advance back to Step 4
  const edit3Pos = await cdp.eval(`(() => {
    const btn = document.querySelector('#inquire-wizard .iw-edit[data-edit-step="3"]') ||
      Array.from(document.querySelectorAll('#inquire-wizard .iw-edit')).pop();
    btn.scrollIntoView({ behavior: 'instant', block: 'center' });
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  await sleep(60);
  if (isMobile) await cdp.tapTouch(edit3Pos.x, edit3Pos.y);
  else await cdp.clickMouse(edit3Pos.x, edit3Pos.y);

  await cdp.waitUntil(() => cdp.eval(`Boolean(document.getElementById('inq-name'))`), 2000, 40, 'jump back to Step 3 via .iw-edit');
  assert.equal(await cdp.eval(`document.getElementById('inq-name').value`), 'Ada Lovelace');
  assert.equal(await cdp.eval(`document.getElementById('inq-email').value`), 'ada@analytical.org');

  // Advance back to Step 4
  const backTo4Pos = await cdp.eval(`(() => {
    const btn = document.getElementById('wizard-next') || document.querySelector('#inquire-wizard button[type="submit"]');
    btn.scrollIntoView({ behavior: 'instant', block: 'center' });
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  await sleep(60);
  if (isMobile) await cdp.tapTouch(backTo4Pos.x, backTo4Pos.y);
  else await cdp.clickMouse(backTo4Pos.x, backTo4Pos.y);
  await cdp.waitUntil(() => cdp.eval(`Boolean(document.getElementById('wizard-submit'))`), 2000, 40, 'return to Step 4');

  // Submit #wizard-submit -> confirmation state
  const submitPos = await cdp.eval(`(() => {
    const btn = document.getElementById('wizard-submit');
    btn.scrollIntoView({ behavior: 'instant', block: 'center' });
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  await sleep(60);
  if (isMobile) await cdp.tapTouch(submitPos.x, submitPos.y);
  else await cdp.clickMouse(submitPos.x, submitPos.y);

  const confirmState = await cdp.waitUntil(
    () =>
      cdp.eval(`(() => {
        const copyBtn = document.getElementById('copy-brief-btn');
        const resetBtn = document.getElementById('wizard-reset-btn');
        if (!copyBtn || !resetBtn) return null;
        return {
          text: (document.getElementById('inquire-wizard')?.textContent || '').replace(/\\s+/g, ' ').trim(),
        };
      })()`),
    2000,
    40,
    'wizard confirmation state'
  );
  assert.match(confirmState.text, /Brief ready/i);
  assert.match(confirmState.text, /Ada Lovelace/);

  // Test #wizard-reset-btn returns to Step 1
  const resetPos = await cdp.eval(`(() => {
    const r = document.getElementById('wizard-reset-btn').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  if (isMobile) await cdp.tapTouch(resetPos.x, resetPos.y);
  else await cdp.clickMouse(resetPos.x, resetPos.y);
  await cdp.waitUntil(
    () => cdp.eval(`(document.querySelector('#inquire-wizard .iw-prog')?.textContent || '').includes('1')`),
    2000,
    40,
    'wizard reset to Step 1'
  );

  errorTracker.assertClean(`${isMobile ? 'Mobile' : 'Desktop'} /inquire`);
};

const verifyHomeStatementSticky = async (cdp, baseUrl, errorTracker) => {
  errorTracker.reset();
  await cdp.setViewport({ width: 1440, height: 900, mobile: false, hasTouch: false });
  await cdp.navigate(`${baseUrl}/`);
  await waitForViewReady(
    cdp,
    `Boolean(document.querySelector('#statement .kt') && document.querySelector('#site-footer #inquire'))`,
    'Desktop / statement sticky check'
  );
  await assertGlobalInvariants(cdp, 'Desktop /');

  const stInfo = await cdp.eval(`(() => {
    const st = document.getElementById('statement');
    const kt = st?.querySelector('.kt');
    return {
      top: st.getBoundingClientRect().top + scrollY,
      height: st.offsetHeight,
      vh: innerHeight,
      hasKtOn: Boolean(kt?.classList.contains('kt-on')),
      pos: kt ? getComputedStyle(kt).position : '',
    };
  })()`);
  assert.equal(stInfo.hasKtOn, true);
  assert.equal(stInfo.pos, 'sticky');

  const midY = stInfo.top + Math.max(100, (stInfo.height - stInfo.vh) * 0.45);
  await cdp.eval(`window.scrollTo(0, ${midY.toFixed(1)})`);
  await sleep(100);
  const pinned = await cdp.eval(`document.documentElement.classList.contains('kt-pinned')`);
  assert.equal(pinned, true, 'Desktop / #statement must pin cleanly after Segment 7 edits');

  errorTracker.assertClean('Desktop /');
};

const runSyntaxChecks = () => {
  console.log('1. Running syntax checks (node --check)...');
  for (const rel of SYNTAX_TARGETS) {
    const res = spawnSync(process.execPath, ['--check', rel], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    assert.equal(
      res.status,
      0,
      `node --check failed for ${rel}:\n${res.stderr || res.stdout}`
    );
  }
  console.log(`   PASS: ${SYNTAX_TARGETS.length} JS/MJS modules syntax-valid.`);
};

const main = async () => {
  runSyntaxChecks();

  const server = await startServer();
  let browser = null;
  try {
    browser = await launchBrowser();
    const { cdp } = browser;

    const runtimeExceptions = [];
    const consoleErrors = [];

    cdp.on('Runtime.exceptionThrown', (params) => {
      const details = params.exceptionDetails || {};
      runtimeExceptions.push(details.exception?.description || details.text || JSON.stringify(details));
    });
    cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        const text = (params.args || []).map((a) => a.value ?? a.description ?? a.type).join(' ');
        consoleErrors.push(text);
      }
    });

    const errorTracker = {
      reset: () => {
        runtimeExceptions.length = 0;
        consoleErrors.length = 0;
      },
      assertClean: (label) => {
        assert.equal(runtimeExceptions.length, 0, `${label} Runtime.exceptionThrown:\n${runtimeExceptions.join('\n')}`);
        assert.equal(consoleErrors.length, 0, `${label} console.error:\n${consoleErrors.join('\n')}`);
      },
    };

    for (const mode of [
      { label: 'Desktop (1440x900)', width: 1440, height: 900, mobile: false, hasTouch: false },
      { label: 'Mobile (390x844)', width: 390, height: 844, mobile: true, hasTouch: true },
    ]) {
      console.log(`2. Running ${mode.label} Segment 7 subpage checks...`);
      await cdp.setViewport({
        width: mode.width,
        height: mode.height,
        mobile: mode.mobile,
        hasTouch: mode.hasTouch,
      });

      const opts = { isMobile: mode.mobile };
      await verifyWorkRoute(cdp, server.baseUrl, opts, errorTracker);
      await verifyCaseStudyRoute(cdp, server.baseUrl, opts, errorTracker);
      await verifyCapabilitiesRoute(cdp, server.baseUrl, opts, errorTracker);
      await verifyAboutRoute(cdp, server.baseUrl, opts, errorTracker);
      await verifyLabsRoutes(cdp, server.baseUrl, opts, errorTracker);
      await verifyInquireRoute(cdp, server.baseUrl, opts, errorTracker);
      console.log(`   PASS: ${mode.label} all subpages passed.`);
    }

    console.log('3. Verifying Home / #statement sticky invariant...');
    await verifyHomeStatementSticky(cdp, server.baseUrl, errorTracker);
    console.log('   PASS: Home / #statement sticky invariant preserved.');

    console.log('ALL SEGMENT 7 ACCEPTANCE CHECKS PASSED.');
  } finally {
    if (browser) await browser.cleanup();
    server.cleanup();
  }
};

main().catch((err) => {
  console.error('SEGMENT 7 TEST FAILURE:', err);
  process.exitCode = 1;
});
