import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LABS } from '../js/data/labs.js';
import { PROJECTS } from '../js/data/projects.js';
import { PROFILE } from '../js/data/profile.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const SYNTAX_TARGETS = [
  'js/components/glyphs.js',
  'js/components/visuals.js',
  'js/views/home.js',
  'js/views/labs.js',
  'js/components/footer.js',
  'tests/segment6.test.mjs',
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
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'seg6-cdp-'));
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
  await sleep(140);
};

const assertNoBrokenImages = async (cdp, contextLabel) => {
  const imgs = await cdp.eval(`(async () => {
    const all = Array.from(document.querySelectorAll('img'));
    await Promise.all(all.map((img) => {
      if (img.complete) return null;
      return new Promise((res) => {
        const t = setTimeout(res, 2500);
        img.addEventListener('load', () => { clearTimeout(t); res(); }, { once: true });
        img.addEventListener('error', () => { clearTimeout(t); res(); }, { once: true });
      });
    }));
    return all.map((img) => ({
      src: img.getAttribute('src') || '',
      cls: img.className || '',
      complete: img.complete,
      naturalWidth: img.naturalWidth,
    }));
  })()`);
  const broken = imgs.filter((i) => !i.complete || i.naturalWidth === 0);
  assert.equal(
    broken.length,
    0,
    `${contextLabel}: broken images found: ${JSON.stringify(broken)}`
  );
};

const assertOverflowAndMasking = async (cdp, label, { checkDarkBands = false } = {}) => {
  const layout = await cdp.eval(`(() => {
    const ox = (el) => (el ? getComputedStyle(el).overflowX : null);
    const footer = document.querySelector('footer.footer');
    const darkBands = Array.from(
      document.querySelectorAll('#app > section:not(.hero), footer.footer')
    ).map((el) => ({
      tag: el.tagName.toLowerCase(),
      id: el.id || '',
      cls: el.className || '',
      bg: getComputedStyle(el).backgroundColor,
      zIndex: parseInt(getComputedStyle(el).zIndex, 10) || 0,
    }));
    return {
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      htmlOx: ox(document.documentElement),
      bodyOx: ox(document.body),
      appOx: ox(document.getElementById('app')),
      footerOx: ox(footer),
      footerBg: footer ? getComputedStyle(footer).backgroundColor : null,
      darkBands,
    };
  })()`);

  assert.ok(
    layout.scrollWidth <= layout.clientWidth,
    `${label}: horizontal overflow (scrollWidth=${layout.scrollWidth} > clientWidth=${layout.clientWidth})`
  );
  for (const [prop, val] of [
    ['html', layout.htmlOx],
    ['body', layout.bodyOx],
    ['#app', layout.appOx],
    ['footer.footer', layout.footerOx],
  ]) {
    assert.equal(
      val,
      'clip',
      `${label}: ${prop} overflow-x must be "clip" (never "hidden"), got "${val}"`
    );
  }
  assert.equal(
    layout.footerBg,
    'rgb(16, 17, 15)',
    `${label}: footer.footer background must be opaque #10110f (rgb(16, 17, 15)), got "${layout.footerBg}"`
  );

  if (checkDarkBands) {
    assert.ok(layout.darkBands.length >= 6, `${label}: expected dark #app > section bands + footer`);
    for (const band of layout.darkBands) {
      assert.ok(
        band.bg === 'rgb(16, 17, 15)' || band.bg === 'rgb(10, 11, 9)',
        `${label}: <${band.tag} id="${band.id}" class="${band.cls}"> must have opaque dark rail-mask background, got "${band.bg}"`
      );
      if (band.id === 'labs' || band.tag === 'footer') {
        assert.equal(
          band.bg,
          'rgb(16, 17, 15)',
          `${label}: <${band.tag} id="${band.id}"> must compute to rgb(16, 17, 15)`
        );
      }
    }
  }
};

const verifyLabsCards = async (cdp, scopeSelector, { isMobile, expectedHeadingTag }) => {
  const expectedTagsBySlug = Object.fromEntries(LABS.map((l) => [l.slug, l.tags]));
  const cardsInfo = await cdp.eval(`(() => {
    const cards = Array.from(document.querySelectorAll(${JSON.stringify(`${scopeSelector} .lx-card`)}));
    return cards.map((card, idx) => {
      const shot = card.querySelector('.lx-shot');
      const badge = shot?.querySelector('.lx-badge');
      const topBar = shot?.querySelector('.arch-visual__top');
      const body = card.querySelector('.lx-body');
      const heading = card.querySelector('.lx-t');
      const link = shot?.getAttribute('href') || '';
      const slug = link.replace(/^\\/labs\\//, '');
      const techItems = Array.from(card.querySelectorAll('.lx-stack .lx-tech')).map((li) => {
        const st = getComputedStyle(li);
        const r = li.getBoundingClientRect();
        const svg = li.querySelector('svg');
        const svgR = svg ? svg.getBoundingClientRect() : null;
        const sr = li.querySelector('.sr-only');
        return {
          width: r.width,
          height: r.height,
          borderTopLeftRadius: st.borderTopLeftRadius,
          borderRadius: st.borderRadius,
          hasSvg: Boolean(svg && svgR && svgR.width > 0 && svgR.height > 0),
          srText: (sr?.textContent || '').trim(),
        };
      });
      const shotR = shot?.getBoundingClientRect();
      const badgeR = badge?.getBoundingClientRect();
      const topBarR = topBar?.getBoundingClientRect();
      const bodyR = body?.getBoundingClientRect();
      const bodySt = body ? getComputedStyle(body) : null;
      return {
        idx,
        slug,
        headingTag: heading ? heading.tagName.toLowerCase() : '',
        shotRect: shotR ? { left: shotR.left, right: shotR.right, top: shotR.top, bottom: shotR.bottom, width: shotR.width, height: shotR.height } : null,
        badgeText: (badge?.textContent || '').trim(),
        badgeRect: badgeR ? { left: badgeR.left, right: badgeR.right, top: badgeR.top, bottom: badgeR.bottom } : null,
        hasTopBar: Boolean(topBar),
        topBarRect: topBarR ? { left: topBarR.left, right: topBarR.right, top: topBarR.top, bottom: topBarR.bottom } : null,
        bodyRect: bodyR ? { left: bodyR.left, right: bodyR.right, top: bodyR.top, bottom: bodyR.bottom, width: bodyR.width, height: bodyR.height } : null,
        bodyOpacity: bodySt ? parseFloat(bodySt.opacity) : -1,
        bodyPointerEvents: bodySt?.pointerEvents || '',
        bodyPosition: bodySt?.position || '',
        techItems,
      };
    });
  })()`);

  assert.equal(
    cardsInfo.length,
    LABS.length,
    `${scopeSelector}: expected ${LABS.length} .lx-card elements, got ${cardsInfo.length}`
  );

  const expectedTechSize = isMobile ? 40 : 46;

  for (const card of cardsInfo) {
    assert.ok(card.shotRect && card.shotRect.width > 0 && card.shotRect.height > 0, `${scopeSelector} card ${card.slug}: missing .lx-shot dimensions`);
    const ratio = card.shotRect.width / card.shotRect.height;
    assert.ok(
      Math.abs(ratio - 4 / 3) < 0.05,
      `${scopeSelector} card ${card.slug}: .lx-shot aspect ratio expected ~1.333 (4/3), got ${ratio.toFixed(4)} (${card.shotRect.width}x${card.shotRect.height})`
    );
    assert.ok(card.badgeText.length > 0, `${scopeSelector} card ${card.slug}: missing .lx-badge text`);
    assert.equal(
      card.hasTopBar,
      false,
      `${scopeSelector} card ${card.slug}: .lx-shot must omit inner .arch-visual__top so .lx-badge never collides`
    );
    if (card.hasTopBar && card.badgeRect && card.topBarRect) {
      assert.equal(
        rectsOverlap(card.badgeRect, card.topBarRect, 1),
        false,
        `${scopeSelector} card ${card.slug}: .lx-badge collides with .arch-visual__top`
      );
    }

    if (expectedHeadingTag) {
      assert.equal(
        card.headingTag,
        expectedHeadingTag,
        `${scopeSelector} card ${card.slug}: expected .lx-t to be <${expectedHeadingTag}>, got <${card.headingTag}>`
      );
    }

    const expectedTags = expectedTagsBySlug[card.slug] || [];
    assert.equal(
      card.techItems.length,
      expectedTags.length,
      `${scopeSelector} card ${card.slug}: expected ${expectedTags.length} .lx-tech icons, got ${card.techItems.length}`
    );
    card.techItems.forEach((tech, ti) => {
      assert.ok(
        Math.abs(tech.width - expectedTechSize) <= 2.5 &&
          Math.abs(tech.height - expectedTechSize) <= 2.5,
        `${scopeSelector} card ${card.slug} tech[${ti}]: expected ~${expectedTechSize}px circle, got ${tech.width}x${tech.height}`
      );
      const radiusPx = parseFloat(tech.borderTopLeftRadius);
      const isCircle =
        tech.borderTopLeftRadius === '50%' ||
        tech.borderRadius === '50%' ||
        Math.abs(radiusPx - tech.width / 2) <= 1.5;
      assert.ok(
        isCircle,
        `${scopeSelector} card ${card.slug} tech[${ti}]: expected circular border-radius: 50%, got "${tech.borderRadius}"`
      );
      assert.ok(tech.hasSvg, `${scopeSelector} card ${card.slug} tech[${ti}]: missing rendered <svg>`);
      assert.equal(
        tech.srText,
        expectedTags[ti],
        `${scopeSelector} card ${card.slug} tech[${ti}]: expected .sr-only "${expectedTags[ti]}", got "${tech.srText}"`
      );
    });

    if (isMobile) {
      assert.equal(
        card.bodyOpacity,
        1,
        `${scopeSelector} mobile card ${card.slug}: expected .lx-body opacity === 1, got ${card.bodyOpacity}`
      );
      assert.equal(
        card.bodyPointerEvents,
        'auto',
        `${scopeSelector} mobile card ${card.slug}: expected .lx-body pointer-events: auto`
      );
      assert.ok(
        card.bodyRect && card.bodyRect.top >= card.shotRect.bottom - 2,
        `${scopeSelector} mobile card ${card.slug}: .lx-body (top=${card.bodyRect?.top}) overlaps .lx-shot (bottom=${card.shotRect.bottom})`
      );
    }
  }

  if (!isMobile) {
    // Desktop hover & focus-within reveal check on first card
    const firstCardCoords = await cdp.eval(`(() => {
      const card = document.querySelector(${JSON.stringify(`${scopeSelector} .lx-card`)});
      card.scrollIntoView({ behavior: 'instant', block: 'center' });
      const r = card.querySelector('.lx-shot').getBoundingClientRect();
      return {
        x: Math.round(r.left + r.width * 0.5),
        y: Math.round(r.top + r.height * 0.45),
      };
    })()`);
    await sleep(80);
    await cdp.moveMouse(10, 10);
    await sleep(80);

    const beforeHover = await cdp.eval(`(() => {
      const body = document.querySelector(${JSON.stringify(`${scopeSelector} .lx-card .lx-body`)});
      const st = getComputedStyle(body);
      return { opacity: parseFloat(st.opacity), pe: st.pointerEvents };
    })()`);
    assert.ok(
      beforeHover.opacity <= 0.05 && beforeHover.pe === 'none',
      `${scopeSelector} desktop: .lx-body should start hidden (opacity=${beforeHover.opacity}, pe=${beforeHover.pe})`
    );

    await cdp.moveMouse(firstCardCoords.x, firstCardCoords.y);
    await cdp.waitUntil(
      () =>
        cdp.eval(`(() => {
          const body = document.querySelector(${JSON.stringify(`${scopeSelector} .lx-card .lx-body`)});
          const st = getComputedStyle(body);
          return parseFloat(st.opacity) >= 0.98 && st.pointerEvents === 'auto';
        })()`),
      2500,
      50,
      `${scopeSelector} desktop hover .lx-body reveal`
    );

    await cdp.moveMouse(10, 10);
    await cdp.waitUntil(
      () =>
        cdp.eval(`(() => {
          const body = document.querySelector(${JSON.stringify(`${scopeSelector} .lx-card .lx-body`)});
          return parseFloat(getComputedStyle(body).opacity) <= 0.05;
        })()`),
      2500,
      50,
      `${scopeSelector} desktop hover leave .lx-body hide`
    );

    // Focus-within reveal
    await cdp.eval(`(() => {
      const link = document.querySelector(${JSON.stringify(`${scopeSelector} .lx-card .lx-t a`)});
      link?.focus();
    })()`);
    await cdp.waitUntil(
      () =>
        cdp.eval(`(() => {
          const body = document.querySelector(${JSON.stringify(`${scopeSelector} .lx-card .lx-body`)});
          const st = getComputedStyle(body);
          return parseFloat(st.opacity) >= 0.98 && st.pointerEvents === 'auto';
        })()`),
      2500,
      50,
      `${scopeSelector} desktop focus-within .lx-body reveal`
    );
    await cdp.eval(`document.activeElement?.blur?.()`);
  }
};

const verifyFooterInquire = async (cdp, { isMobile }) => {
  // Scroll footer and #email into view so IntersectionObserver triggers .in on #email
  await cdp.eval(`(() => {
    const email = document.getElementById('email');
    email?.scrollIntoView({ behavior: 'instant', block: 'center' });
  })()`);
  await sleep(120);

  // Wait for #email.in and both .bm-u path stroke-dashoffset -> 0
  await cdp.waitUntil(
    () =>
      cdp.eval(`(() => {
        const email = document.getElementById('email');
        if (!email || !email.classList.contains('in')) return false;
        const paths = Array.from(email.querySelectorAll('.bm-u path'));
        return paths.length === 2 && paths.every((p) => parseFloat(getComputedStyle(p).strokeDashoffset) <= 0.05);
      })()`),
    3500,
    60,
    '#email.in .bm-u path stroke-dashoffset -> 0'
  );

  const footerData = await cdp.eval(`(() => {
    const footer = document.getElementById('site-footer');
    const inquire = footer?.querySelector('#inquire');
    const inqH = inquire?.querySelector('#inq-h');
    const inqHw = inquire?.querySelector('#inq-hw');
    const shapes = ['s0', 's1', 's2', 's3'].map((cls) => {
      const el = inqHw?.querySelector('.' + cls);
      if (!el) return { cls, exists: false };
      const r = el.getBoundingClientRect();
      const after = getComputedStyle(el, '::after');
      return {
        cls,
        exists: true,
        width: r.width,
        height: r.height,
        afterBg: after.backgroundColor,
        afterBgImg: after.backgroundImage,
        afterW: parseFloat(after.width) || 0,
        afterH: parseFloat(after.height) || 0,
      };
    });

    const email = document.getElementById('email');
    const lines = Array.from(email?.querySelectorAll('.bm-l') || []).map((l) =>
      (l.textContent || '').replace(/\\s+/g, ' ').trim()
    );
    const bmAt = email?.querySelector('.bm-at');
    const bmAtSt = bmAt ? getComputedStyle(bmAt) : null;
    const bmPaths = Array.from(email?.querySelectorAll('.bm-u path') || []).map((p) => ({
      stroke: getComputedStyle(p).stroke,
      dashoffset: parseFloat(getComputedStyle(p).strokeDashoffset),
    }));
    const emailR = email?.getBoundingClientRect();

    const socials = Array.from(inquire?.querySelectorAll('.soc.soc-lg') || []).map((s) => {
      const r = s.getBoundingClientRect();
      const st = getComputedStyle(s);
      return {
        href: s.getAttribute('href') || '',
        width: r.width,
        height: r.height,
        borderTopLeftRadius: st.borderTopLeftRadius,
        borderRadius: st.borderRadius,
      };
    });

    const foot = inquire?.querySelector('.foot');
    const footSt = foot ? getComputedStyle(foot) : null;
    const footCols = footSt ? footSt.gridTemplateColumns.trim().split(/\\s+/).length : 0;
    const footChildren = Array.from(foot?.children || []).map((c) => {
      const r = c.getBoundingClientRect();
      return { text: (c.textContent || '').trim(), top: r.top, height: r.height, left: r.left };
    });

    const rig = inquire?.querySelector('.rig');
    const rigBody = inquire?.querySelector('.rig-body');
    const rigArm = inquire?.querySelector('.rig-arm');
    const rigFig = inquire?.querySelector('.inq-figure');
    const row2 = inquire?.querySelector('.inq-row2');
    const hiBtn = inquire?.querySelector('.inq-hi');
    const hiText = inquire?.querySelector('.inq-hi-t');

    const rectObj = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
    };

    return {
      hasFooter: Boolean(footer),
      inquireInFooter: Boolean(inquire),
      inqHLabel: inqH?.getAttribute('aria-label') || '',
      inqHwText: (inqHw?.textContent || '').replace(/\\s+/g, ' ').trim(),
      shapes,
      emailClass: email?.className || '',
      emailText: (email?.textContent || '').replace(/\\s+/g, ' ').trim(),
      emailLines: lines,
      emailRight: emailR ? emailR.right : 0,
      bmAtColor: bmAtSt?.color || '',
      bmAtStrokeW: bmAtSt ? parseFloat(bmAtSt.webkitTextStrokeWidth) || 0 : 0,
      bmPaths,
      socials,
      footCols,
      footChildren,
      footRect: rectObj(foot),
      inqHRect: rectObj(inqH),
      rigRect: rectObj(rig),
      rigBodyRect: rectObj(rigBody),
      rigArmRect: rectObj(rigArm),
      rigFigRect: rectObj(rigFig),
      row2Rect: rectObj(row2),
      rigAnim: rig ? getComputedStyle(rig).animationName : 'none',
      rigBodyAnim: rigBody ? getComputedStyle(rigBody).animationName : 'none',
      rigArmAnim: rigArm ? getComputedStyle(rigArm).animationName : 'none',
      rigBodyLoaded: Boolean(rigBody?.complete && rigBody?.naturalWidth > 0),
      rigArmLoaded: Boolean(rigArm?.complete && rigArm?.naturalWidth > 0),
      initialHiText: (hiText?.textContent || '').trim(),
      hiExists: Boolean(hiBtn),
    };
  })()`);

  assert.ok(footerData.hasFooter && footerData.inquireInFooter, '#site-footer must contain #inquire');
  assert.match(footerData.inqHLabel.toLowerCase(), /let's talk/, '#inq-h aria-label must be "Let\'s talk"');
  assert.match(footerData.inqHwText.toLowerCase(), /let's/, '#inq-hw must contain "let\'s"');
  assert.match(footerData.inqHwText.toLowerCase(), /talk/, '#inq-hw must contain "talk"');

  for (const s of footerData.shapes) {
    assert.ok(s.exists, `Missing geometric shape .${s.cls} inside #inq-hw`);
    assert.ok(s.width > 0 && s.height > 0, `Shape .${s.cls} has zero bounding box (${s.width}x${s.height})`);
    assert.ok(s.afterW > 0 && s.afterH > 0, `Shape .${s.cls}::after has zero size (${s.afterW}x${s.afterH})`);
    const hasPaint =
      (s.afterBg && s.afterBg !== 'rgba(0, 0, 0, 0)') ||
      (s.afterBgImg && s.afterBgImg !== 'none');
    assert.ok(hasPaint, `Shape .${s.cls}::after lacks colored paint (bg=${s.afterBg}, bgImg=${s.afterBgImg})`);
  }

  assert.ok(footerData.emailClass.includes('big-mail'), '#email must have .big-mail class');
  assert.equal(footerData.emailLines.length, 2, `Expected 2 .bm-l lines inside #email, got ${footerData.emailLines.length}`);
  assert.equal(footerData.emailLines[0], `${PROFILE.emailUser}@`);
  assert.equal(footerData.emailLines[1], `${PROFILE.emailDomain}${PROFILE.emailTld}`);
  assert.equal(footerData.emailText.includes('..'), false, `Email must not contain double dots: "${footerData.emailText}"`);
  if (isMobile) {
    assert.ok(
      footerData.emailRight <= 390,
      `Mobile #email overflows 390px viewport (right=${footerData.emailRight})`
    );
  }
  assert.equal(footerData.bmAtColor, 'rgba(0, 0, 0, 0)', `.bm-at must be hollow (transparent fill), got ${footerData.bmAtColor}`);
  assert.ok(footerData.bmAtStrokeW > 0, `.bm-at must have non-zero -webkit-text-stroke-width, got ${footerData.bmAtStrokeW}`);
  assert.equal(footerData.bmPaths.length, 2, 'Expected 2 .bm-u path SVG underlines');
  for (const p of footerData.bmPaths) {
    assert.ok(p.dashoffset <= 0.05, `Expected .bm-u path stroke-dashoffset -> 0, got ${p.dashoffset}`);
  }

  assert.equal(footerData.socials.length, 4, `Expected 4 .soc.soc-lg social links, got ${footerData.socials.length}`);
  for (const soc of footerData.socials) {
    assert.ok(
      Math.abs(soc.width - 64) <= 1.5 && Math.abs(soc.height - 64) <= 1.5,
      `.soc.soc-lg (${soc.href}) expected 64x64px, got ${soc.width}x${soc.height}`
    );
    const radiusPx = parseFloat(soc.borderTopLeftRadius);
    const isCircle =
      soc.borderTopLeftRadius === '50%' ||
      soc.borderRadius === '50%' ||
      Math.abs(radiusPx - 32) <= 1.5;
    assert.ok(isCircle, `.soc.soc-lg (${soc.href}) expected circular border-radius: 50%, got "${soc.borderRadius}"`);
  }

  const expectedFootCols = isMobile ? 2 : 4;
  assert.equal(
    footerData.footCols,
    expectedFootCols,
    `.foot expected ${expectedFootCols} columns (${isMobile ? 'mobile' : 'desktop'}), got ${footerData.footCols}`
  );
  assert.equal(footerData.footChildren.length, 4, 'Expected 4 items inside .foot');
  if (!isMobile) {
    const centers = footerData.footChildren.map((c) => c.top + c.height / 2);
    const center0 = centers[0];
    assert.ok(
      centers.every((cy) => Math.abs(cy - center0) <= 4),
      `Desktop .foot 4 columns should vertically align on 1 row, got centers=${JSON.stringify(centers)}`
    );
  }

  assert.ok(footerData.rigRect && footerData.rigRect.width > 40 && footerData.rigRect.height > 40, 'Invalid .rig dimensions');
  assert.ok(footerData.rigBodyRect && footerData.rigBodyRect.width > 40 && footerData.rigBodyRect.height > 40, 'Invalid .rig-body dimensions');
  assert.ok(footerData.rigArmRect && footerData.rigArmRect.width > 40 && footerData.rigArmRect.height > 40, 'Invalid .rig-arm dimensions');
  assert.ok(footerData.rigBodyLoaded && footerData.rigArmLoaded, '.rig-body and .rig-arm images must load cleanly');
  assert.notEqual(footerData.rigAnim, 'none', '.rig must have an active CSS animation');
  assert.notEqual(footerData.rigBodyAnim, 'none', '.rig-body must have an active CSS animation');
  assert.notEqual(footerData.rigArmAnim, 'none', '.rig-arm must have an active CSS animation');

  if (isMobile) {
    assert.ok(
      footerData.rigFigRect && footerData.inqHRect && footerData.row2Rect && footerData.footRect,
      'Missing mobile footer layout rects'
    );
    assert.ok(
      footerData.rigFigRect.top >= footerData.inqHRect.bottom - 2 &&
        footerData.rigFigRect.top >= footerData.row2Rect.bottom - 2,
      `Mobile .inq-figure (top=${footerData.rigFigRect.top}) must render below #inq-h (bottom=${footerData.inqHRect.bottom}) and .inq-row2 (bottom=${footerData.row2Rect.bottom})`
    );
    assert.ok(
      footerData.rigFigRect.bottom <= footerData.footRect.top + 2,
      `Mobile .inq-figure (bottom=${footerData.rigFigRect.bottom}) must render above .foot (top=${footerData.footRect.top})`
    );
  }

  // Test greeting click cycling (.inq-hi and .rig-btn)
  assert.equal(footerData.initialHiText, 'Hi there!', `Expected initial greeting "Hi there!", got "${footerData.initialHiText}"`);
  assert.ok(footerData.hiExists, 'Missing .inq-hi speech pill');

  const hiCoords = await cdp.eval(`(() => {
    const btn = document.querySelector('.inq-hi');
    btn.scrollIntoView({ behavior: 'instant', block: 'center' });
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  await sleep(80);
  if (isMobile) await cdp.tapTouch(hiCoords.x, hiCoords.y);
  else await cdp.clickMouse(hiCoords.x, hiCoords.y);

  const hiPopState = await cdp.waitUntil(
    () =>
      cdp.eval(`(() => {
        const btn = document.getElementById('footer-hi-btn');
        if (!btn) return null;
        const anim = getComputedStyle(btn).animationName;
        const hasPop = btn.classList.contains('pop');
        return hasPop && anim && anim !== 'none' ? { hasPop, anim } : null;
      })()`),
    1000,
    20,
    '#footer-hi-btn .pop hiPop animation'
  );
  assert.equal(hiPopState.hasPop, true, '#footer-hi-btn must receive .pop on click');
  assert.equal(
    hiPopState.anim,
    'hiPop',
    `Expected #footer-hi-btn animationName "hiPop", got "${hiPopState.anim}"`
  );

  const greetingAfterHiClick = await cdp.waitUntil(
    () =>
      cdp.eval(`(() => {
        const t = (document.querySelector('.inq-hi-t')?.textContent || '').trim();
        return t && t !== 'Hi there!' ? t : null;
      })()`),
    2000,
    50,
    '.inq-hi greeting cycle'
  );

  const rigCoords = await cdp.eval(`(() => {
    const btn = document.querySelector('.rig-btn');
    btn.scrollIntoView({ behavior: 'instant', block: 'center' });
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height * 0.65 };
  })()`);
  await sleep(80);
  if (isMobile) await cdp.tapTouch(rigCoords.x, rigCoords.y);
  else await cdp.clickMouse(rigCoords.x, rigCoords.y);

  await cdp.waitUntil(
    () =>
      cdp.eval(`(() => {
        const t = (document.querySelector('.inq-hi-t')?.textContent || '').trim();
        return t && t !== ${JSON.stringify(greetingAfterHiClick)};
      })()`),
    2000,
    50,
    '.rig-btn greeting cycle'
  );

  // Test Copy Email button (#copy-email-btn) -> clipboard write + "Copied!" + #toast
  await cdp.eval(`(() => {
    window.__copiedClipboard = [];
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      const orig = navigator.clipboard.writeText.bind(navigator.clipboard);
      navigator.clipboard.writeText = async (txt) => {
        window.__copiedClipboard.push(String(txt));
        try {
          return await orig(txt);
        } catch {
          return undefined;
        }
      };
    } else {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (txt) => {
            window.__copiedClipboard.push(String(txt));
          },
        },
      });
    }
    const btn = document.getElementById('copy-email-btn');
    btn.scrollIntoView({ behavior: 'instant', block: 'center' });
  })()`);
  await sleep(80);

  const copyBtnCoords = await cdp.eval(`(() => {
    const r = document.getElementById('copy-email-btn').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  if (isMobile) await cdp.tapTouch(copyBtnCoords.x, copyBtnCoords.y);
  else await cdp.clickMouse(copyBtnCoords.x, copyBtnCoords.y);

  const copyFeedback = await cdp.waitUntil(
    () =>
      cdp.eval(`(() => {
        const btn = document.getElementById('copy-email-btn');
        const toast = document.getElementById('toast');
        const btnText = (btn?.textContent || '').trim();
        const toastVisible = Boolean(toast?.classList.contains('is-visible'));
        const toastText = (toast?.textContent || '').trim();
        const copied = window.__copiedClipboard || [];
        if (btnText === 'Copied!' && toastVisible && toastText.length > 0 && copied.length > 0) {
          return { btnText, toastText, copied };
        }
        return null;
      })()`),
    2500,
    50,
    '#copy-email-btn Copied! + #toast feedback'
  );
  assert.equal(copyFeedback.btnText, 'Copied!');
  assert.ok(
    copyFeedback.copied.includes(PROFILE.email),
    `Expected clipboard write of "${PROFILE.email}", got ${JSON.stringify(copyFeedback.copied)}`
  );
  assert.match(copyFeedback.toastText, /copied/i);
};

const verifyLabsIntermediateWidths = async (cdp, scopeSelector) => {
  const viewports = [
    { width: 861, height: 900 },
    { width: 1024, height: 768 },
  ];

  for (const vp of viewports) {
    await cdp.setViewport({ width: vp.width, height: vp.height, mobile: false, hasTouch: false });
    await sleep(120);

    const cardCount = await cdp.eval(
      `document.querySelectorAll(${JSON.stringify(`${scopeSelector} .lx-card`)}).length`
    );
    assert.equal(
      cardCount,
      LABS.length,
      `${vp.width}x${vp.height} ${scopeSelector}: expected ${LABS.length} .lx-card elements`
    );

    for (let idx = 0; idx < cardCount; idx++) {
      const coords = await cdp.eval(`(() => {
        const card = document.querySelectorAll(${JSON.stringify(`${scopeSelector} .lx-card`)})[${idx}];
        card.scrollIntoView({ behavior: 'instant', block: 'center' });
        const r = card.querySelector('.lx-shot').getBoundingClientRect();
        return { x: Math.round(r.left + r.width * 0.5), y: Math.round(r.top + r.height * 0.5) };
      })()`);
      await sleep(80);
      await cdp.moveMouse(coords.x, coords.y);

      const state = await cdp.waitUntil(
        () =>
          cdp.eval(`(() => {
            const card = document.querySelectorAll(${JSON.stringify(`${scopeSelector} .lx-card`)})[${idx}];
            const body = card.querySelector('.lx-body');
            const badge = card.querySelector('.lx-badge');
            const lxN = card.querySelector('.lx-n');
            if (parseFloat(getComputedStyle(body).opacity) < 0.98) return null;
            const cR = card.getBoundingClientRect();
            const bR = body.getBoundingClientRect();
            const badgeR = badge?.getBoundingClientRect();
            const nR = lxN?.getBoundingClientRect();
            return {
              bodyScrollH: body.scrollHeight,
              cardClientH: card.clientHeight,
              bodyTop: bR.top,
              bodyBottom: bR.bottom,
              cardTop: cR.top,
              cardBottom: cR.bottom,
              badgeRect: badgeR ? { left: badgeR.left, right: badgeR.right, top: badgeR.top, bottom: badgeR.bottom } : null,
              lxNRect: nR ? { left: nR.left, right: nR.right, top: nR.top, bottom: nR.bottom } : null,
            };
          })()`),
        2500,
        50,
        `${vp.width}x${vp.height} ${scopeSelector} card[${idx}] hover .lx-body`
      );

      assert.ok(
        state.bodyScrollH <= state.cardClientH + 2,
        `${vp.width}x${vp.height} ${scopeSelector} card[${idx}]: .lx-body scrollHeight (${state.bodyScrollH}) exceeds .lx-card clientHeight (${state.cardClientH})`
      );
      assert.ok(
        state.bodyTop >= state.cardTop - 1 && state.bodyBottom <= state.cardBottom + 1,
        `${vp.width}x${vp.height} ${scopeSelector} card[${idx}]: .lx-body [${state.bodyTop}, ${state.bodyBottom}] overflows .lx-card [${state.cardTop}, ${state.cardBottom}]`
      );
      assert.ok(
        state.badgeRect && state.lxNRect,
        `${vp.width}x${vp.height} ${scopeSelector} card[${idx}]: missing .lx-badge or .lx-n`
      );
      assert.ok(
        state.lxNRect.top >= state.badgeRect.bottom - 1 && !rectsOverlap(state.badgeRect, state.lxNRect, 1),
        `${vp.width}x${vp.height} ${scopeSelector} card[${idx}]: .lx-n (top=${state.lxNRect.top}) collides with .lx-badge (bottom=${state.badgeRect.bottom})`
      );

      await cdp.moveMouse(10, 10);
      await sleep(60);
    }
  }
};

const verifyStatementSticky = async (cdp) => {
  const stInfo = await cdp.eval(`(() => {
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

  assert.equal(stInfo.hasKtOn, true, 'Desktop #statement .kt must have .kt-on');
  assert.equal(stInfo.position, 'sticky', 'Desktop #statement .kt.kt-on must have position: sticky');

  await cdp.eval(`window.scrollTo(0, 0)`);
  await sleep(80);
  assert.equal(
    await cdp.eval(`document.documentElement.classList.contains('kt-pinned')`),
    false,
    'html.kt-pinned should be false at scrollY=0'
  );

  const midY = stInfo.top + Math.max(100, (stInfo.height - stInfo.vh) * 0.45);
  await cdp.eval(`window.scrollTo(0, ${midY.toFixed(1)})`);
  await sleep(100);
  const pinnedState = await cdp.eval(`(() => {
    const kt = document.querySelector('#statement .kt');
    return {
      ktTop: kt.getBoundingClientRect().top,
      pinned: document.documentElement.classList.contains('kt-pinned'),
    };
  })()`);
  assert.equal(pinnedState.pinned, true, 'html.kt-pinned must toggle true while #statement is pinned');
  assert.ok(Math.abs(pinnedState.ktTop) <= 2, `Expected #statement .kt top ~ 0 when pinned, got ${pinnedState.ktTop}`);

  await cdp.eval(`window.scrollTo(0, 0)`);
  await sleep(80);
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

const runDesktopChecks = async (cdp, baseUrl, errorTracker) => {
  console.log('2. Running Desktop (1440x900) Segment 6 checks...');
  await cdp.setViewport({ width: 1440, height: 900, mobile: false, hasTouch: false });

  // Home '/'
  errorTracker.reset();
  await cdp.navigate(`${baseUrl}/`);
  await waitForViewReady(
    cdp,
    `Boolean(document.querySelector('#labs .lx-card') && document.querySelector('#site-footer #inquire'))`,
    'desktop home view ready'
  );
  await assertOverflowAndMasking(cdp, 'Desktop /', { checkDarkBands: true });
  await assertNoBrokenImages(cdp, 'Desktop /');
  await verifyStatementSticky(cdp);
  await verifyLabsCards(cdp, '#labs', { isMobile: false, expectedHeadingTag: 'h3' });
  await verifyFooterInquire(cdp, { isMobile: false });
  await verifyLabsIntermediateWidths(cdp, '#labs');
  await cdp.setViewport({ width: 1440, height: 900, mobile: false, hasTouch: false });
  errorTracker.assertClean('Desktop /');

  // Subpage '/labs'
  errorTracker.reset();
  await cdp.navigate(`${baseUrl}/labs`);
  await waitForViewReady(
    cdp,
    `Boolean(document.querySelector('#app .lx-card') && document.querySelector('#site-footer #inquire'))`,
    'desktop /labs ready'
  );
  await assertOverflowAndMasking(cdp, 'Desktop /labs');
  await assertNoBrokenImages(cdp, 'Desktop /labs');
  await verifyLabsCards(cdp, '#app', { isMobile: false, expectedHeadingTag: 'h2' });
  errorTracker.assertClean('Desktop /labs');

  // Subpage '/labs/:slug' (real lab slug + fallback alias route) and remaining routes
  const routes = [
    { path: `/labs/${LABS[0].slug}`, ready: `Boolean(document.querySelector('.lab-visual .arch-visual__top'))` },
    { path: '/labs/kafka-order-pipeline', ready: `Boolean(document.querySelector('#app .lx-card'))` },
    { path: '/work', ready: `Boolean(document.querySelector('#app'))` },
    { path: `/work/${PROJECTS[0].slug}`, ready: `Boolean(document.querySelector('.case-topbar'))` },
    { path: '/capabilities', ready: `Boolean(document.querySelector('.cap-list .cap-row'))` },
    { path: '/about', ready: `Boolean(document.querySelector('.about-page-intro'))` },
    { path: '/inquire', ready: `Boolean(document.querySelector('#inquire-wizard') && document.querySelector('#site-footer #inquire'))` },
  ];

  for (const r of routes) {
    errorTracker.reset();
    await cdp.navigate(`${baseUrl}${r.path}`);
    await waitForViewReady(cdp, r.ready, `desktop ${r.path} ready`);
    await assertOverflowAndMasking(cdp, `Desktop ${r.path}`);
    await assertNoBrokenImages(cdp, `Desktop ${r.path}`);
    errorTracker.assertClean(`Desktop ${r.path}`);
  }

  console.log('   PASS: Desktop 1440x900 checks.');
};

const runMobileChecks = async (cdp, baseUrl, errorTracker) => {
  console.log('3. Running Mobile (390x844, touch/coarse) Segment 6 checks...');
  await cdp.setViewport({ width: 390, height: 844, mobile: true, hasTouch: true });

  // Mobile Home '/'
  errorTracker.reset();
  await cdp.navigate(`${baseUrl}/`);
  await waitForViewReady(
    cdp,
    `Boolean(document.querySelector('#labs .lx-card') && document.querySelector('#site-footer #inquire'))`,
    'mobile home ready'
  );
  await assertOverflowAndMasking(cdp, 'Mobile /', { checkDarkBands: true });
  await assertNoBrokenImages(cdp, 'Mobile /');
  await verifyLabsCards(cdp, '#labs', { isMobile: true, expectedHeadingTag: 'h3' });
  await verifyFooterInquire(cdp, { isMobile: true });
  errorTracker.assertClean('Mobile /');

  // Mobile '/labs'
  errorTracker.reset();
  await cdp.navigate(`${baseUrl}/labs`);
  await waitForViewReady(
    cdp,
    `Boolean(document.querySelector('#app .lx-card') && document.querySelector('#site-footer #inquire'))`,
    'mobile /labs ready'
  );
  await assertOverflowAndMasking(cdp, 'Mobile /labs');
  await assertNoBrokenImages(cdp, 'Mobile /labs');
  await verifyLabsCards(cdp, '#app', { isMobile: true, expectedHeadingTag: 'h2' });
  errorTracker.assertClean('Mobile /labs');

  // Mobile '/labs/:slug' & '/inquire'
  for (const r of [
    { path: `/labs/${LABS[0].slug}`, ready: `Boolean(document.querySelector('.lab-visual'))` },
    { path: '/inquire', ready: `Boolean(document.querySelector('#inquire-wizard') && document.querySelector('#site-footer #inquire'))` },
  ]) {
    errorTracker.reset();
    await cdp.navigate(`${baseUrl}${r.path}`);
    await waitForViewReady(cdp, r.ready, `mobile ${r.path} ready`);
    await assertOverflowAndMasking(cdp, `Mobile ${r.path}`);
    await assertNoBrokenImages(cdp, `Mobile ${r.path}`);
    errorTracker.assertClean(`Mobile ${r.path}`);
  }

  console.log('   PASS: Mobile 390x844 checks.');
};

const main = async () => {
  runSyntaxChecks();

  const server = await startServer();
  let browser = null;
  try {
    browser = await launchBrowser();
    const { cdp } = browser;

    try {
      await cdp.send('Browser.grantPermissions', {
        permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'],
        origin: server.baseUrl,
      });
    } catch {
      // Fallback spy handles clipboard verification if CDP permission API differs
    }

    const runtimeExceptions = [];
    const consoleErrors = [];

    cdp.on('Runtime.exceptionThrown', (params) => {
      const details = params.exceptionDetails || {};
      runtimeExceptions.push(
        details.exception?.description || details.text || JSON.stringify(details)
      );
    });
    cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        const text = (params.args || [])
          .map((a) => a.value ?? a.description ?? a.type)
          .join(' ');
        consoleErrors.push(text);
      }
    });

    const errorTracker = {
      reset: () => {
        runtimeExceptions.length = 0;
        consoleErrors.length = 0;
      },
      assertClean: (label) => {
        assert.equal(
          runtimeExceptions.length,
          0,
          `${label} had Runtime.exceptionThrown:\n${runtimeExceptions.join('\n')}`
        );
        assert.equal(
          consoleErrors.length,
          0,
          `${label} had console.error:\n${consoleErrors.join('\n')}`
        );
      },
    };

    await runDesktopChecks(cdp, server.baseUrl, errorTracker);
    await runMobileChecks(cdp, server.baseUrl, errorTracker);

    console.log('ALL SEGMENT 6 ACCEPTANCE & REGRESSION CHECKS PASSED.');
  } finally {
    if (browser) await browser.cleanup();
    server.cleanup();
  }
};

main().catch((err) => {
  console.error('SEGMENT 6 TEST FAILURE:', err);
  process.exitCode = 1;
});
