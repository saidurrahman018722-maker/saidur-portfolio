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

const DESKTOP_WIDTHS = [1440, 1280, 1024, 900, 861];
const STACKED_WIDTHS = [860, 768, 390];
const DPR_SCALES = [1, 2];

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

  async setViewport({ width, height = 900, dpr = 1, mobile = false, hasTouch = false }) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: dpr,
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
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vis-layout-cdp-'));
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
        return loader.classList.contains('leave') || st.display === 'none' || st.pointerEvents === 'none' || Number(st.opacity) === 0;
      })()`),
    4000,
    60,
    'initial loader dismissal'
  );
  await cdp.eval(`document.fonts?.ready?.then(() => true) ?? true`);
  await sleep(120);
};

const waitForHomeReady = (cdp) =>
  waitForViewReady(
    cdp,
    `Boolean(document.querySelector('.hero') && document.querySelector('#statement-h') && document.querySelector('#capx .cap-card:not([hidden]) .cap-card-char'))`,
    'home view ready'
  );

const verifyVectorGlyphs = async (cdp, dpr) => {
  const result = await cdp.eval(`(() => {
    const symbols = Array.from(document.querySelectorAll('svg defs symbol[id^="g-"]')).map((sym) => ({
      id: sym.id,
      viewBox: sym.getAttribute('viewBox'),
      pathCount: sym.querySelectorAll('path').length,
      paths: Array.from(sym.querySelectorAll('path')).map((p) => ({
        d: p.getAttribute('d') || '',
        transform: p.getAttribute('transform') || '',
      })),
    }));

    const glSvgs = Array.from(document.querySelectorAll('svg.gl')).map((svg) => {
      const st = getComputedStyle(svg);
      const r = svg.getBoundingClientRect();
      const inStatement = Boolean(svg.closest('#statement-h'));
      const inBareInline = Boolean(svg.closest('h1.disp, p.say, #statement-h'));
      const parentEl = svg.closest('h1.disp, p.say, #statement-h');
      const parentFs = parentEl ? parseFloat(getComputedStyle(parentEl).fontSize) : 0;
      const parentW = parentEl ? parentEl.getBoundingClientRect().width : 0;
      const parts = st.transformOrigin.split(' ').map((v) => parseFloat(v));
      return {
        viewBox: svg.getAttribute('viewBox'),
        overflow: st.overflow,
        spin: svg.classList.contains('spin'),
        inStatement,
        inBareInline,
        parentFs,
        parentW,
        cssWidth: parseFloat(st.width) || 0,
        cssHeight: parseFloat(st.height) || 0,
        width: r.width,
        height: r.height,
        originX: parts[0],
        originY: parts[1],
        animName: st.animationName,
        animDuration: st.animationDuration,
        animIter: st.animationIterationCount,
        useHref: svg.querySelector('use')?.getAttribute('href') || '',
      };
    });

    const kfxSvgs = Array.from(document.querySelectorAll('.k-fx svg')).map((svg) => ({
      fx: svg.closest('.k-fx')?.getAttribute('data-fx') || '',
      viewBox: svg.getAttribute('viewBox'),
    }));

    return { symbols, glSvgs, kfxSvgs };
  })()`);

  assert.ok(result.symbols.length >= 17, `Expected >= 17 #g-* symbols, found ${result.symbols.length}`);
  for (const sym of result.symbols) {
    assert.equal(sym.viewBox, '0 0 100 100', `Symbol #${sym.id} viewBox must be "0 0 100 100", got "${sym.viewBox}"`);
  }

  const pinwheel = result.symbols.find((s) => s.id === 'g-pinwheel');
  assert.ok(pinwheel, 'Missing #g-pinwheel symbol');
  assert.equal(pinwheel.pathCount, 4, `#g-pinwheel must have 4 distinct blade paths, got ${pinwheel.pathCount}`);
  const uniqueBlades = new Set(pinwheel.paths.map((p) => `${p.d}|${p.transform}`));
  assert.equal(uniqueBlades.size, 4, '#g-pinwheel blades must have 4 distinct geometry/transform entries');

  assert.ok(result.kfxSvgs.length >= 3, `Expected >= 3 .k-fx SVGs, found ${result.kfxSvgs.length}`);
  for (const kfx of result.kfxSvgs) {
    assert.equal(kfx.viewBox, '0 0 100 100', `.k-fx[data-fx="${kfx.fx}"] SVG viewBox must be "0 0 100 100", got "${kfx.viewBox}"`);
  }

  const statementGlCount = result.glSvgs.filter((g) => g.inStatement).length;
  assert.equal(statementGlCount, 3, `Expected 3 .gl SVGs in #statement-h, found ${statementGlCount}`);

  for (const gl of result.glSvgs) {
    assert.equal(gl.viewBox, '0 0 100 100', `DPR=${dpr}: .gl (${gl.useHref}) viewBox must be "0 0 100 100", got "${gl.viewBox}"`);
    assert.equal(gl.overflow, 'visible', `DPR=${dpr}: .gl (${gl.useHref}) overflow must be "visible", got "${gl.overflow}"`);

    if (gl.cssWidth > 0 && gl.cssHeight > 0 && gl.spin) {
      assert.ok(
        Math.abs(gl.originX - gl.cssWidth / 2) <= 2.5 && Math.abs(gl.originY - gl.cssHeight / 2) <= 2.5,
        `DPR=${dpr}: .gl.spin (${gl.useHref}) transformOrigin (${gl.originX}, ${gl.originY}) not centered on ${gl.cssWidth}x${gl.cssHeight}`
      );
      if (!gl.inStatement) {
        assert.notEqual(gl.animName, 'none', `DPR=${dpr}: .gl.spin (${gl.useHref}) must have active spin animation`);
        assert.equal(gl.animDuration, '16s', `DPR=${dpr}: .gl.spin (${gl.useHref}) duration must be 16s`);
        assert.equal(gl.animIter, 'infinite', `DPR=${dpr}: .gl.spin (${gl.useHref}) must loop infinitely`);
      }
    }

    if (gl.inBareInline && gl.cssWidth > 0) {
      assert.ok(
        gl.cssWidth >= gl.parentFs * 0.5 && gl.cssWidth <= gl.parentFs * 1.15,
        `DPR=${dpr}: bare inline .gl (${gl.useHref}) width=${gl.cssWidth}px should scale proportionally to parent fontSize=${gl.parentFs}px (not container width=${gl.parentW}px)`
      );
    }
  }
};

const verifyCapabilitiesAndCutout = async (cdp, dpr) => {
  // Check portrait cutout image natural dimensions, transparent corners & tight bottom trim
  const cutoutInfo = await cdp.eval(`(async () => {
    const img = document.querySelector('#capx .cap-card:not([hidden]) .cap-card-char');
    if (!img) return { exists: false };
    if (!img.complete) {
      await new Promise((res) => {
        img.addEventListener('load', res, { once: true });
        img.addEventListener('error', res, { once: true });
      });
    }
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) return { exists: true, naturalWidth: w, naturalHeight: h };

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, w, h).data;
    const alphaAt = (x, y) => data[(y * w + x) * 4 + 3];

    let bottomMaxAlpha = 0;
    let lowestOpaqueRow = -1;
    for (let y = h - 1; y >= 0; y--) {
      let rowOpaque = false;
      for (let x = 0; x < w; x++) {
        const a = alphaAt(x, y);
        if (y >= h - 5 && a > bottomMaxAlpha) bottomMaxAlpha = a;
        if (a > 10) {
          rowOpaque = true;
          break;
        }
      }
      if (rowOpaque && lowestOpaqueRow === -1) {
        lowestOpaqueRow = y;
        break;
      }
    }

    return {
      exists: true,
      naturalWidth: w,
      naturalHeight: h,
      corners: [
        alphaAt(0, 0),
        alphaAt(w - 1, 0),
        alphaAt(0, h - 1),
        alphaAt(w - 1, h - 1),
      ],
      bottomMaxAlpha,
      bottomEmptyRows: h - 1 - lowestOpaqueRow,
    };
  })()`);

  assert.ok(cutoutInfo.exists, 'Missing .cap-card-char');
  assert.ok(cutoutInfo.naturalWidth > 0 && cutoutInfo.naturalHeight > 0, 'capability_builder.png failed to load');
  assert.deepEqual(
    cutoutInfo.corners,
    [0, 0, 0, 0],
    `DPR=${dpr}: capability_builder.png corners must have alpha === 0, got ${JSON.stringify(cutoutInfo.corners)}`
  );
  assert.ok(
    cutoutInfo.bottomMaxAlpha > 10 && cutoutInfo.bottomEmptyRows <= 4,
    `DPR=${dpr}: capability_builder.png must have tight bottom trim (bottomEmptyRows=${cutoutInfo.bottomEmptyRows}, bottomMaxAlpha=${cutoutInfo.bottomMaxAlpha})`
  );

  // Scroll #capx into view, check hover 16s duration + zero-flash tab switching across all 6 tabs
  const tiles = await cdp.eval(`(() => {
    const capx = document.getElementById('capx');
    capx.scrollIntoView({ behavior: 'instant', block: 'center' });
    return Array.from(capx.querySelectorAll('.cap-tile')).map((t, i) => {
      const r = t.getBoundingClientRect();
      return { index: i, id: t.id, x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
  })()`);
  await sleep(120);
  assert.equal(tiles.length, 6, `Expected 6 .cap-tile buttons, found ${tiles.length}`);

  for (const tile of tiles) {
    // Hover tile via CDP mouseMoved (triggers pointerenter)
    await cdp.moveMouse(tile.x, tile.y);
    const hoverCheck = await cdp.eval(`(() => {
      const btn = document.getElementById(${JSON.stringify(tile.id)});
      const gl = btn.querySelector('.gl');
      const cardsWrap = document.querySelector('#capx .cap-cards');
      const activeCard = document.getElementById(btn.getAttribute('aria-controls'));
      const cardSt = getComputedStyle(activeCard);
      const wrapSt = getComputedStyle(cardsWrap);
      const emoGl = activeCard.querySelector('.cap-card-emo .gl');
      const emoSt = emoGl ? getComputedStyle(emoGl) : null;
      const charSt = activeCard.querySelector('.cap-card-char') ? getComputedStyle(activeCard.querySelector('.cap-card-char')) : null;
      return {
        expanded: btn.getAttribute('aria-expanded'),
        cardHidden: activeCard.hidden,
        tileGlAnimDur: gl ? getComputedStyle(gl).animationDuration : null,
        tileGlSpin: gl ? gl.classList.contains('spin') : false,
        wrapBg: wrapSt.backgroundColor,
        cardBg: cardSt.backgroundColor,
        cardOpacity: parseFloat(cardSt.opacity),
        emoGlSpin: emoGl ? emoGl.classList.contains('spin') : false,
        emoGlAnimDur: emoSt?.animationDuration || '',
        emoGlOrigin: emoSt?.transformOrigin || '',
        emoGlWidth: emoSt ? parseFloat(emoSt.width) || 0 : 0,
        emoGlHeight: emoSt ? parseFloat(emoSt.height) || 0 : 0,
        charBlend: charSt?.mixBlendMode || '',
      };
    })()`);

    assert.equal(hoverCheck.expanded, 'true', `DPR=${dpr}: hovering ${tile.id} must expand it`);
    assert.equal(hoverCheck.cardHidden, false, `DPR=${dpr}: hovering ${tile.id} must reveal its card`);
    if (hoverCheck.tileGlSpin) {
      assert.equal(
        hoverCheck.tileGlAnimDur,
        '16s',
        `DPR=${dpr}: hovering ${tile.id} snapped animationDuration to ${hoverCheck.tileGlAnimDur} instead of 16s`
      );
    }
    if (hoverCheck.emoGlSpin && hoverCheck.emoGlWidth > 0 && hoverCheck.emoGlHeight > 0) {
      const [ox, oy] = hoverCheck.emoGlOrigin.split(' ').map(parseFloat);
      assert.ok(
        Math.abs(ox - hoverCheck.emoGlWidth / 2) <= 2.5 &&
          Math.abs(oy - hoverCheck.emoGlHeight / 2) <= 2.5,
        `DPR=${dpr}: ${tile.id} card .cap-card-emo .gl.spin transformOrigin (${ox}, ${oy}) not centered on ${hoverCheck.emoGlWidth}x${hoverCheck.emoGlHeight}`
      );
      assert.equal(hoverCheck.emoGlAnimDur, '16s');
    }
    assert.equal(hoverCheck.wrapBg, 'rgb(242, 240, 232)', `DPR=${dpr}: .cap-cards background must be opaque --fg`);
    assert.equal(hoverCheck.cardBg, 'rgb(242, 240, 232)', `DPR=${dpr}: .cap-card background must be opaque --fg`);
    assert.ok(
      hoverCheck.cardOpacity >= 0.99,
      `DPR=${dpr}: .cap-card opacity dipped to ${hoverCheck.cardOpacity} on hover switch (black/gray flash)`
    );

    // Click tile and verify immediate post-click opacity stays >= 0.99
    await cdp.clickMouse(tile.x, tile.y);
    const clickCheck = await cdp.eval(`(() => {
      const btn = document.getElementById(${JSON.stringify(tile.id)});
      const activeCard = document.getElementById(btn.getAttribute('aria-controls'));
      const cardSt = getComputedStyle(activeCard);
      const wrapSt = getComputedStyle(document.querySelector('#capx .cap-cards'));
      return {
        expanded: btn.getAttribute('aria-expanded'),
        cardHidden: activeCard.hidden,
        wrapBg: wrapSt.backgroundColor,
        cardOpacity: parseFloat(cardSt.opacity),
      };
    })()`);

    assert.equal(clickCheck.expanded, 'true', `DPR=${dpr}: clicking ${tile.id} must keep it expanded`);
    assert.equal(clickCheck.cardHidden, false);
    assert.equal(clickCheck.wrapBg, 'rgb(242, 240, 232)');
    assert.ok(
      clickCheck.cardOpacity >= 0.99,
      `DPR=${dpr}: .cap-card opacity dipped to ${clickCheck.cardOpacity} on click switch (black/gray flash)`
    );
  }

  // Return to first tile cleanly
  await cdp.clickMouse(tiles[0].x, tiles[0].y);
  await sleep(60);
};

const verifyDesktopWidth = async (cdp, width, dpr) => {
  await cdp.setViewport({ width, height: 900, dpr, mobile: false, hasTouch: false });
  await cdp.eval(`window.scrollTo(0, 0)`);
  await sleep(160);

  const metrics = await cdp.eval(`(() => {
    const doc = document.documentElement;
    const scrollWidth = doc.scrollWidth;
    const clientWidth = doc.clientWidth;

    const heroCopy = document.querySelector('.hero-copy');
    const heroFig = document.querySelector('.hero-figure');
    const heroFigArt = document.querySelector('.hero-figure__art');
    const heroLineLast = document.querySelector('.hero-copy .hero-line:last-child');
    const rotEl = document.querySelector('.hero-copy .rot');
    const rotW = document.querySelector('.hero-copy .rot-w');

    const measureHeroWord = (word) => {
      if (!rotEl || !rotW || !heroLineLast) return null;
      const prevText = rotW.textContent;
      const prevWidth = rotEl.style.width;
      const probe = document.createElement('span');
      probe.className = 'rot-w';
      probe.style.position = 'absolute';
      probe.style.visibility = 'hidden';
      probe.style.pointerEvents = 'none';
      probe.style.left = '-9999px';
      probe.textContent = word;
      rotEl.parentNode.appendChild(probe);
      const w = probe.getBoundingClientRect().width;
      probe.remove();

      rotW.textContent = word;
      rotEl.style.width = w.toFixed(2) + 'px';
      const lineR = heroLineLast.getBoundingClientRect();
      const figR = heroFig.getBoundingClientRect();
      const figArtR = heroFigArt.getBoundingClientRect();
      const copyR = heroCopy.getBoundingClientRect();
      rotW.textContent = prevText;
      rotEl.style.width = prevWidth;

      const rObj = (r) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height });
      return {
        word,
        lineLast: rObj(lineR),
        heroFig: rObj(figR),
        heroFigArt: rObj(figArtR),
        heroCopy: rObj(copyR),
      };
    };

    const heroDev = measureHeroWord('developer');
    const heroArch = measureHeroWord('architect');

    const capCard = document.querySelector('#capx .cap-card:not([hidden])');
    const capChar = capCard?.querySelector('.cap-card-char');
    const capWork = capCard?.querySelector('.cap-card-work');
    const capCharSt = capChar ? getComputedStyle(capChar) : null;

    const rObj = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
    };

    return {
      scrollWidth,
      clientWidth,
      heroFigDisplay: heroFig ? getComputedStyle(heroFig).display : 'none',
      heroDev,
      heroArch,
      capCard: rObj(capCard),
      capChar: rObj(capChar),
      capWork: rObj(capWork),
      capCharNatW: capChar?.naturalWidth || 0,
      capCharNatH: capChar?.naturalHeight || 0,
      capCharObjFit: capCharSt?.objectFit || '',
    };
  })()`);

  assert.ok(
    metrics.scrollWidth <= metrics.clientWidth,
    `Width ${width}px DPR=${dpr}: horizontal overflow (${metrics.scrollWidth} > ${metrics.clientWidth})`
  );
  assert.notEqual(metrics.heroFigDisplay, 'none', `Width ${width}px DPR=${dpr}: .hero-figure must stay visible`);

  for (const check of [metrics.heroDev, metrics.heroArch]) {
    assert.ok(check, `Width ${width}px DPR=${dpr}: missing hero line metrics`);
    assert.ok(
      check.heroFig.left >= check.heroCopy.right - 20,
      `Width ${width}px DPR=${dpr}: .hero-figure (${check.heroFig.left}) dropped below or inside .hero-copy (${check.heroCopy.right})`
    );
    assert.ok(
      check.lineLast.right <= check.heroFig.left + 2 && !rectsOverlap(check.lineLast, check.heroFigArt, 0),
      `Width ${width}px DPR=${dpr} word="${check.word}": .hero-line:last-child (right=${check.lineLast.right.toFixed(1)}) overlaps .hero-figure (left=${check.heroFig.left.toFixed(1)})`
    );
  }

  assert.ok(metrics.capCard && metrics.capChar && metrics.capWork, `Width ${width}px DPR=${dpr}: missing .cap-card elements`);
  const natRatio = metrics.capCharNatW / Math.max(1, metrics.capCharNatH);
  const renRatio = metrics.capChar.width / Math.max(1, metrics.capChar.height);
  assert.ok(
    Math.abs(renRatio - natRatio) <= 0.08,
    `Width ${width}px DPR=${dpr}: .cap-card-char aspect ratio distorted (rendered=${renRatio.toFixed(3)}, natural=${natRatio.toFixed(3)})`
  );
  assert.ok(
    metrics.capChar.top < metrics.capWork.top,
    `Width ${width}px DPR=${dpr}: .cap-card-char (top=${metrics.capChar.top.toFixed(1)}) dropped below .cap-card-work (top=${metrics.capWork.top.toFixed(1)})`
  );
  assert.ok(
    metrics.capChar.left >= metrics.capCard.left + metrics.capCard.width * 0.35,
    `Width ${width}px DPR=${dpr}: .cap-card-char not positioned on right side (left=${metrics.capChar.left.toFixed(1)}, cardLeft=${metrics.capCard.left.toFixed(1)}, cardW=${metrics.capCard.width.toFixed(1)})`
  );
  assert.ok(
    metrics.capChar.height >= metrics.capCard.height * 0.42,
    `Width ${width}px DPR=${dpr}: .cap-card-char too small alongside text (height=${metrics.capChar.height.toFixed(1)}, cardH=${metrics.capCard.height.toFixed(1)})`
  );
};

const verifyStackedWidth = async (cdp, width, dpr) => {
  const isTouchMobile = width <= 390;
  await cdp.setViewport({
    width,
    height: 844,
    dpr,
    mobile: isTouchMobile,
    hasTouch: isTouchMobile,
  });
  await sleep(160);

  const metrics = await cdp.eval(`(() => {
    const doc = document.documentElement;
    const heroFig = document.querySelector('.hero-figure');
    const heroCast = document.querySelector('.hero-cast');
    const heroLinks = document.querySelector('.hero-copy .links');
    const capCard = document.querySelector('#capx .cap-card');
    const capChar = capCard?.querySelector('.cap-card-char');
    const capHeading = capCard?.querySelector('.cap-card-h');
    const rObj = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
    };
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      heroFigDisplay: heroFig ? getComputedStyle(heroFig).display : 'none',
      heroCastDisplay: heroCast ? getComputedStyle(heroCast).display : 'none',
      heroCast: rObj(heroCast),
      heroLinks: rObj(heroLinks),
      capCharOrder: capChar ? getComputedStyle(capChar).order : '',
      capChar: rObj(capChar),
      capHeading: rObj(capHeading),
    };
  })()`);

  assert.ok(
    metrics.scrollWidth <= metrics.clientWidth,
    `Stacked ${width}px DPR=${dpr}: horizontal overflow (${metrics.scrollWidth} > ${metrics.clientWidth})`
  );
  assert.equal(metrics.heroFigDisplay, 'none', `Stacked ${width}px DPR=${dpr}: .hero-figure should be hidden`);
  assert.notEqual(metrics.heroCastDisplay, 'none', `Stacked ${width}px DPR=${dpr}: .hero-cast should be visible`);
  assert.ok(
    metrics.heroCast.top >= metrics.heroLinks.bottom - 4,
    `Stacked ${width}px DPR=${dpr}: .hero-cast (top=${metrics.heroCast.top}) must stack below .hero-copy .links (bottom=${metrics.heroLinks.bottom})`
  );
  assert.equal(metrics.capCharOrder, '-1', `Stacked ${width}px DPR=${dpr}: .cap-card-char order must be -1`);
  assert.ok(
    metrics.capChar.bottom <= metrics.capHeading.top + 16,
    `Stacked ${width}px DPR=${dpr}: .cap-card-char (bottom=${metrics.capChar.bottom}) must stack above .cap-card-h (top=${metrics.capHeading.top})`
  );
};

const verifyR3HomeConstraints = async (cdp, dpr) => {
  await cdp.setViewport({ width: 1440, height: 900, dpr, mobile: false, hasTouch: false });
  await sleep(160);

  // 1. overflow-x: clip, opaque rail masking on dark bands + footer
  const r3Base = await cdp.eval(`(() => {
    const ox = (el) => (el ? getComputedStyle(el).overflowX : null);
    const darkBands = Array.from(
      document.querySelectorAll('#app > section:not(.hero), footer.footer')
    ).map((el) => ({
      tag: el.tagName.toLowerCase(),
      id: el.id || '',
      cls: el.className || '',
      bg: getComputedStyle(el).backgroundColor,
      zIndex: getComputedStyle(el).zIndex,
    }));
    return {
      htmlOx: ox(document.documentElement),
      bodyOx: ox(document.body),
      appOx: ox(document.getElementById('app')),
      darkBands,
    };
  })()`);

  assert.equal(r3Base.htmlOx, 'clip', `DPR=${dpr}: html overflow-x must be "clip", got "${r3Base.htmlOx}"`);
  assert.equal(r3Base.bodyOx, 'clip', `DPR=${dpr}: body overflow-x must be "clip", got "${r3Base.bodyOx}"`);
  assert.equal(r3Base.appOx, 'clip', `DPR=${dpr}: #app overflow-x must be "clip", got "${r3Base.appOx}"`);

  assert.ok(r3Base.darkBands.length >= 6, 'Expected dark #app > section bands and footer.footer');
  for (const band of r3Base.darkBands) {
    assert.ok(
      band.bg === 'rgb(16, 17, 15)' || band.bg === 'rgb(10, 11, 9)',
      `DPR=${dpr}: Band <${band.tag} id="${band.id}" class="${band.cls}"> must have opaque dark rail-mask background, got "${band.bg}"`
    );
  }

  // 2. #statement sticky pinning + applySlide IT/BY no-overlap
  const statementInfo = await cdp.eval(`(() => {
    const st = document.getElementById('statement');
    const kt = st?.querySelector('.kt');
    return {
      top: st.getBoundingClientRect().top + scrollY,
      height: st.offsetHeight,
      vh: innerHeight,
      hasKtOn: Boolean(kt?.classList.contains('kt-on')),
      position: kt ? getComputedStyle(kt).position : '',
    };
  })()`);

  assert.equal(statementInfo.hasKtOn, true, `DPR=${dpr}: #statement .kt must have .kt-on on desktop`);
  assert.equal(statementInfo.position, 'sticky', `DPR=${dpr}: .kt.kt-on must have position: sticky`);

  const totalTravel = Math.max(1, statementInfo.height - statementInfo.vh);
  for (const tProbe of [2.5, 13.8, 14.1, 14.35, 14.55, 14.75]) {
    const scrollTarget = statementInfo.top + (tProbe / 18.9) * totalTravel;
    await cdp.eval(`window.scrollTo(0, ${scrollTarget.toFixed(1)})`);
    await sleep(60);

    const frame = await cdp.eval(`(() => {
      const kt = document.querySelector('#statement .kt');
      const r = kt.getBoundingClientRect();
      const inspectWord = (k) => {
        const w = document.querySelector('#statement-h .w[data-k="' + k + '"]');
        if (!w) return null;
        const wr = w.getBoundingClientRect();
        const c = w.querySelector('.c');
        const cr = c ? c.getBoundingClientRect() : null;
        const cTrans = c ? getComputedStyle(c).transform : 'none';
        let ty = 0;
        if (cTrans && cTrans !== 'none') {
          const m = new DOMMatrixReadOnly(cTrans);
          ty = m.m42;
        }
        const ch = cr ? cr.height : wr.height;
        return {
          rect: { left: wr.left, right: wr.right, top: wr.top, bottom: wr.bottom, width: wr.width, height: wr.height },
          cYOffset: ty,
          visible: ch > 0 && Math.abs(ty) < ch * 0.85,
        };
      };
      return {
        ktTop: r.top,
        pinned: document.documentElement.classList.contains('kt-pinned'),
        judge: inspectWord('judge'),
        pinwheel: inspectWord('pinwheel'),
        it: inspectWord('it'),
        by: inspectWord('by'),
      };
    })()`);

    assert.ok(
      Math.abs(frame.ktTop) <= 2,
      `DPR=${dpr} t=${tProbe}: #statement .kt must pin at top=0, got top=${frame.ktTop}`
    );
    assert.equal(frame.pinned, true, `DPR=${dpr} t=${tProbe}: html.kt-pinned must be active while pinned`);

    if (tProbe >= 13.6) {
      if (frame.it?.visible && frame.pinwheel) {
        assert.ok(
          !rectsOverlap(frame.it.rect, frame.pinwheel.rect, 1),
          `DPR=${dpr} t=${tProbe}: "IT" overlaps <pinwheel>`
        );
      }
      if (frame.it?.visible && frame.judge) {
        assert.ok(
          !rectsOverlap(frame.it.rect, frame.judge.rect, 1),
          `DPR=${dpr} t=${tProbe}: "IT" overlaps "JUDGE"`
        );
      }
      if (frame.by?.visible && frame.it?.visible) {
        assert.ok(
          !rectsOverlap(frame.by.rect, frame.it.rect, 1),
          `DPR=${dpr} t=${tProbe}: "BY" overlaps "IT"`
        );
      }
    }
  }

  await cdp.eval(`window.scrollTo(0, 0)`);
  await sleep(60);
};

const verifySubpages = async (cdp, baseUrl, dpr, errorTracker) => {
  await cdp.setViewport({ width: 1440, height: 900, dpr, mobile: false, hasTouch: false });

  // /about
  errorTracker.reset();
  await cdp.navigate(`${baseUrl}/about`);
  await waitForViewReady(
    cdp,
    `Boolean(document.querySelector('.about-page-intro') && document.querySelector('.about-page-portrait img'))`,
    '/about ready'
  );
  const aboutInfo = await cdp.eval(`(async () => {
    const img = document.querySelector('.about-page-portrait img');
    if (img && !img.complete) {
      await new Promise((res) => {
        img.addEventListener('load', res, { once: true });
        img.addEventListener('error', res, { once: true });
      });
    }
    return {
      pathname: location.pathname,
      hasH1: Boolean(document.querySelector('h1')),
      hasIntro: Boolean(document.querySelector('.about-page-intro')),
      hasCopy: Boolean(document.querySelector('.about-editorial__copy')),
      timelineCount: document.querySelectorAll('.timeline-row').length,
      toolboxCount: document.querySelectorAll('.toolbox-card').length,
      imgWidth: img?.naturalWidth || 0,
      imgBlend: img ? getComputedStyle(img).mixBlendMode : '',
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    };
  })()`);
  assert.equal(aboutInfo.pathname, '/about');
  assert.ok(aboutInfo.hasH1 && aboutInfo.hasIntro && aboutInfo.hasCopy, '/about missing core selectors');
  assert.ok(aboutInfo.timelineCount >= 4, `/about expected >= 4 .timeline-row items, got ${aboutInfo.timelineCount}`);
  assert.ok(aboutInfo.toolboxCount >= 6, `/about expected >= 6 .toolbox-card items, got ${aboutInfo.toolboxCount}`);
  assert.ok(aboutInfo.imgWidth > 0, '/about portrait failed to load');
  assert.equal(aboutInfo.imgBlend, 'normal', `DPR=${dpr}: /about portrait mix-blend-mode must be "normal", got "${aboutInfo.imgBlend}"`);
  assert.ok(aboutInfo.scrollWidth <= aboutInfo.clientWidth, `/about horizontal overflow at DPR=${dpr}`);
  errorTracker.assertClean(`/about DPR=${dpr}`);

  // /capabilities
  errorTracker.reset();
  await cdp.navigate(`${baseUrl}/capabilities`);
  await waitForViewReady(
    cdp,
    `Boolean(document.querySelector('.page-hero__split') && document.querySelector('.cap-list .cap-row'))`,
    '/capabilities ready'
  );
  const capPageInfo = await cdp.eval(`(() => {
    const h1Svg = document.querySelector('h1 .glyph-inline svg');
    return {
      pathname: location.pathname,
      hasH1: Boolean(document.querySelector('h1')),
      hasSplit: Boolean(document.querySelector('.page-hero__split')),
      hasCopy: Boolean(document.querySelector('.page-hero__copy')),
      rowCount: document.querySelectorAll('.cap-list .cap-row').length,
      titleCount: document.querySelectorAll('.cap-row__title').length,
      descCount: document.querySelectorAll('.cap-row__desc').length,
      seenCount: document.querySelectorAll('.cap-row__seen').length,
      h1SvgViewBox: h1Svg?.getAttribute('viewBox') || '',
      h1SvgPathCount: h1Svg?.querySelectorAll('path').length || 0,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    };
  })()`);
  assert.equal(capPageInfo.pathname, '/capabilities');
  assert.ok(capPageInfo.hasH1 && capPageInfo.hasSplit && capPageInfo.hasCopy, '/capabilities missing core selectors');
  assert.equal(capPageInfo.rowCount, 6, `/capabilities expected 6 .cap-row items, got ${capPageInfo.rowCount}`);
  assert.equal(capPageInfo.titleCount, 6);
  assert.equal(capPageInfo.descCount, 6);
  assert.equal(capPageInfo.seenCount, 6);
  assert.equal(capPageInfo.h1SvgViewBox, '0 0 100 100', `/capabilities h1 pinwheel glyph viewBox must be "0 0 100 100", got "${capPageInfo.h1SvgViewBox}"`);
  assert.equal(capPageInfo.h1SvgPathCount, 4, `/capabilities h1 pinwheel glyph must have 4 blade paths, got ${capPageInfo.h1SvgPathCount}`);
  assert.ok(capPageInfo.scrollWidth <= capPageInfo.clientWidth, `/capabilities horizontal overflow at DPR=${dpr}`);
  errorTracker.assertClean(`/capabilities DPR=${dpr}`);
};

const main = async () => {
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
        assert.equal(runtimeExceptions.length, 0, `${label} had Runtime.exceptionThrown:\n${runtimeExceptions.join('\n')}`);
        assert.equal(consoleErrors.length, 0, `${label} had console.error:\n${consoleErrors.join('\n')}`);
      },
    };

    for (const dpr of DPR_SCALES) {
      console.log(`Running visual-layout checks at DPR=${dpr}x...`);
      await cdp.setViewport({ width: 1440, height: 900, dpr, mobile: false, hasTouch: false });
      errorTracker.reset();
      await cdp.navigate(`${server.baseUrl}/`);
      await waitForHomeReady(cdp);

      console.log(`  [1/6] Vector glyphs & spin geometry (DPR=${dpr}x)...`);
      await verifyVectorGlyphs(cdp, dpr);

      console.log(`  [2/6] Capabilities hover 16s, zero-flash tabs & cutout alpha (DPR=${dpr}x)...`);
      await verifyCapabilitiesAndCutout(cdp, dpr);

      console.log(`  [3/6] Desktop & intermediate widths (${DESKTOP_WIDTHS.join(', ')}) (DPR=${dpr}x)...`);
      for (const width of DESKTOP_WIDTHS) {
        await verifyDesktopWidth(cdp, width, dpr);
      }

      console.log(`  [4/6] Stacked mobile/tablet widths (${STACKED_WIDTHS.join(', ')}) (DPR=${dpr}x)...`);
      for (const width of STACKED_WIDTHS) {
        await verifyStackedWidth(cdp, width, dpr);
      }

      console.log(`  [5/6] R3 home constraints (overflow-x: clip, sticky, rail masking, IT/BY slide) (DPR=${dpr}x)...`);
      await verifyR3HomeConstraints(cdp, dpr);
      errorTracker.assertClean(`Home DPR=${dpr}`);

      console.log(`  [6/6] /about & /capabilities subpages (DPR=${dpr}x)...`);
      await verifySubpages(cdp, server.baseUrl, dpr, errorTracker);
    }

    console.log('ALL VISUAL-LAYOUT ACCEPTANCE & REGRESSION CHECKS PASSED (1x & 2x DPR).');
  } finally {
    if (browser) await browser.cleanup();
    server.cleanup();
  }
};

main().catch((err) => {
  console.error('VISUAL-LAYOUT TEST FAILURE:', err);
  process.exitCode = 1;
});
