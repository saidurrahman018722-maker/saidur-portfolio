import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROJECT_CATEGORIES, PROJECTS, countProjectsByCategory } from '../js/data/projects.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const SYNTAX_TARGETS = [
  'js/views/home.js',
  'js/main.js',
  'js/router.js',
  'js/data/projects.js',
];

const BROWSER_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];

const LIVE_SLUGS = ['arknights-cv', 'doraemon-shinchan-cv'];
const CARDS_2_EXPECTED_WIDTH = 1152; // 80vw at 1440px
const CARDS_3_EXPECTED_WIDTH = 633.6; // 44vw at 1440px
const LIST_TITLE_EXPECTED_PX = 54.4; // 3.4rem at 16px root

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

  async dragMouse(startX, startY, endX, endY, steps = 12) {
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: startX,
      y: startY,
      button: 'none',
      pointerType: 'mouse',
    });
    await this.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x: startX,
      y: startY,
      button: 'left',
      clickCount: 1,
      pointerType: 'mouse',
    });
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = startX + (endX - startX) * t;
      const y = startY + (endY - startY) * t;
      await this.send('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        x,
        y,
        button: 'left',
        buttons: 1,
        pointerType: 'mouse',
      });
      await sleep(16);
    }
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x: endX,
      y: endY,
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
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'seg5-cdp-'));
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

const waitForHomeReady = async (cdp) => {
  await cdp.waitUntil(
    () =>
      cdp.eval(
        `Boolean(document.querySelector('#work #cards-2 .card') && document.querySelector('#work #cards-3 .card') && document.querySelector('#list .item'))`
      ),
    8000,
    60,
    'home view #work mount'
  );
  // Allow initial load curtain / loader wipe to dismiss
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
  await sleep(150);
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
  console.log(`   PASS: ${SYNTAX_TARGETS.length} JS modules syntax-valid.`);
};

const runDesktopChecks = async (cdp, baseUrl, errorTracker) => {
  console.log('2. Running Desktop (1440x900) acceptance & regression checks...');
  await cdp.setViewport({ width: 1440, height: 900, mobile: false, hasTouch: false });
  errorTracker.reset();
  await cdp.navigate(`${baseUrl}/`);
  await waitForHomeReady(cdp);

  // Horizontal overflow & error check
  const layout0 = await cdp.eval(`({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    pathname: location.pathname
  })`);
  assert.equal(layout0.pathname, '/');
  assert.ok(
    layout0.scrollWidth <= layout0.clientWidth,
    `Desktop horizontal overflow: scrollWidth=${layout0.scrollWidth} > clientWidth=${layout0.clientWidth}`
  );

  // Segments 1-4 + #labs + footer + #work-h continuity
  const sections = await cdp.eval(`(() => {
    const check = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return { exists: false };
      const r = el.getBoundingClientRect();
      return {
        exists: true,
        height: r.height,
        width: r.width,
        textLen: (el.textContent || '').trim().length,
      };
    };
    const workH = document.getElementById('work-h');
    const workHFontSize = workH ? parseFloat(getComputedStyle(workH).fontSize) : 0;
    const inquireAnchor = document.querySelector('a[href="/inquire"], #inquire');
    return {
      statement: check('#statement'),
      about: check('#about'),
      state: check('.state'),
      marks: check('.marks'),
      capabilities: check('#capabilities'),
      skills: check('#skills'),
      work: check('#work'),
      labs: check('#labs'),
      footer: check('#site-footer'),
      hasInquireSurface: Boolean(inquireAnchor),
      workHExists: Boolean(workH),
      workHFontSize,
    };
  })()`);

  for (const key of ['statement', 'about', 'state', 'marks', 'capabilities', 'skills', 'work', 'labs', 'footer']) {
    assert.ok(sections[key].exists, `Missing section: ${key}`);
    assert.ok(sections[key].height > 40, `Section ${key} collapsed (height=${sections[key].height})`);
    assert.ok(sections[key].textLen > 0, `Section ${key} has empty text`);
  }
  assert.ok(sections.hasInquireSurface, 'Missing /inquire CTA or #inquire surface');
  assert.ok(sections.workHExists, 'Missing #work-h heading');
  assert.ok(
    sections.workHFontSize >= 42,
    `#work-h computed fontSize too small (${sections.workHFontSize}px)`
  );

  // Marquee dimensions & structure (#cards-2 ~80vw, #cards-3 ~44vw)
  const mqStats = await cdp.eval(`(() => {
    const inspectMq = (id) => {
      const mq = document.getElementById(id);
      const track = mq?.querySelector('.mq-track');
      const cards = Array.from(mq?.querySelectorAll('.card') || []);
      const firstCard = cards[0];
      const rect = firstCard?.getBoundingClientRect();
      const half = cards.length / 2;
      const secondHalfHidden = cards.slice(half).every(
        (c) => c.getAttribute('aria-hidden') === 'true' && c.getAttribute('tabindex') === '-1'
      );
      return {
        exists: Boolean(mq && track),
        cardCount: cards.length,
        firstWidth: rect ? rect.width : 0,
        secondHalfHidden,
      };
    };
    return {
      cards2: inspectMq('cards-2'),
      cards3: inspectMq('cards-3'),
      livePills: Array.from(document.querySelectorAll('#work .card .tag-live')).map((el) => ({
        slug: el.closest('.card')?.getAttribute('href') || '',
        text: (el.textContent || '').trim(),
      })),
    };
  })()`);

  assert.ok(mqStats.cards2.exists && mqStats.cards2.cardCount >= 10, 'Invalid #cards-2 marquee');
  assert.ok(mqStats.cards3.exists && mqStats.cards3.cardCount >= 10, 'Invalid #cards-3 marquee');
  assert.ok(mqStats.cards2.secondHalfHidden, '#cards-2 duplicated half must be aria-hidden + tabindex=-1');
  assert.ok(mqStats.cards3.secondHalfHidden, '#cards-3 duplicated half must be aria-hidden + tabindex=-1');
  assert.ok(
    Math.abs(mqStats.cards2.firstWidth - CARDS_2_EXPECTED_WIDTH) <= 20,
    `#cards-2 card width expected ~${CARDS_2_EXPECTED_WIDTH}px (80vw), got ${mqStats.cards2.firstWidth}px`
  );
  assert.ok(
    Math.abs(mqStats.cards3.firstWidth - CARDS_3_EXPECTED_WIDTH) <= 20,
    `#cards-3 card width expected ~${CARDS_3_EXPECTED_WIDTH}px (44vw), got ${mqStats.cards3.firstWidth}px`
  );

  for (const liveSlug of LIVE_SLUGS) {
    const matches = mqStats.livePills.filter((p) => p.slug === `/work/${liveSlug}`);
    assert.ok(matches.length >= 1, `Missing .tag-live pill on live project /work/${liveSlug}`);
    assert.ok(
      matches.every((m) => m.text === 'Live'),
      `Expected .tag-live text "Live" on /work/${liveSlug}, got ${JSON.stringify(matches)}`
    );
  }
  const nonLiveTagPills = mqStats.livePills.filter(
    (p) => !LIVE_SLUGS.some((s) => p.slug === `/work/${s}`)
  );
  assert.equal(
    nonLiveTagPills.length,
    0,
    `Non-live projects should not render .tag-live: ${JSON.stringify(nonLiveTagPills)}`
  );

  // Pointer drag on #cards-2 and #cards-3 (>50px drag shifts transform & does NOT navigate)
  for (const mqId of ['cards-2', 'cards-3']) {
    const box = await cdp.eval(`(() => {
      const mq = document.getElementById(${JSON.stringify(mqId)});
      mq.scrollIntoView({ behavior: 'instant', block: 'center' });
      const r = mq.getBoundingClientRect();
      const track = mq.querySelector('.mq-track');
      const m = new DOMMatrixReadOnly(getComputedStyle(track).transform);
      return { cx: r.left + r.width * 0.5, cy: r.top + r.height * 0.5, txBefore: m.m41 };
    })()`);
    await sleep(80);
    const dragDelta = -180;
    await cdp.dragMouse(box.cx + 90, box.cy, box.cx + 90 + dragDelta, box.cy, 12);
    await sleep(120);
    const after = await cdp.eval(`(() => {
      const mq = document.getElementById(${JSON.stringify(mqId)});
      const track = mq.querySelector('.mq-track');
      const m = new DOMMatrixReadOnly(getComputedStyle(track).transform);
      return { txAfter: m.m41, pathname: location.pathname };
    })()`);
    assert.equal(after.pathname, '/', `Dragging #${mqId} accidentally navigated to ${after.pathname}`);
    assert.ok(
      Math.abs(after.txAfter - box.txBefore) > 30,
      `Dragging #${mqId} did not shift track transform noticeably (before=${box.txBefore}, after=${after.txAfter})`
    );
  }

  // Hover on marquee card reveals .ov and .go (opacity > 0.9)
  const hoverTarget = await cdp.eval(`(() => {
    const mq = document.getElementById('cards-2');
    mq.scrollIntoView({ behavior: 'instant', block: 'center' });
    const mqRect = mq.getBoundingClientRect();
    const cards = Array.from(mq.querySelectorAll('.card'));
    const visible = cards.find((c) => {
      const r = c.getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth && r.left < mqRect.right - 100 && r.right > mqRect.left + 100;
    }) || cards[0];
    const r = visible.getBoundingClientRect();
    return {
      x: Math.max(20, Math.min(innerWidth - 20, r.left + r.width / 2)),
      y: r.top + r.height / 2,
      href: visible.getAttribute('href'),
    };
  })()`);
  await cdp.moveMouse(hoverTarget.x, hoverTarget.y);
  await sleep(480);
  const hoverState = await cdp.eval(`(() => {
    const targetHref = ${JSON.stringify(hoverTarget.href)};
    const card =
      Array.from(document.querySelectorAll('#cards-2 .card')).find(
        (c) => c.getAttribute('href') === targetHref && c.matches(':hover')
      ) || document.elementFromPoint(${hoverTarget.x}, ${hoverTarget.y})?.closest('.card');
    if (!card) return null;
    const ov = card.querySelector('.ov');
    const go = card.querySelector('.go');
    return {
      ovOpacity: ov ? parseFloat(getComputedStyle(ov).opacity) : 0,
      goOpacity: go ? parseFloat(getComputedStyle(go).opacity) : 0,
      charCount: card.querySelectorAll('.ov-t .ch').length,
    };
  })()`);
  assert.ok(hoverState, 'Could not inspect hovered marquee card');
  assert.ok(hoverState.ovOpacity > 0.9, `Expected .ov opacity > 0.9 on hover, got ${hoverState.ovOpacity}`);
  assert.ok(hoverState.goOpacity > 0.9, `Expected .go opacity > 0.9 on hover, got ${hoverState.goOpacity}`);
  assert.ok(hoverState.charCount > 0, 'Expected split-character .ov-t .ch spans inside .ov');

  // Keyboard focus framing inside .mq keeps scrollLeft === 0
  await cdp.eval(`(() => {
    const mq = document.getElementById('cards-2');
    const third = mq.querySelectorAll('.card')[2];
    third?.focus();
  })()`);
  await sleep(100);
  const focusCheck = await cdp.eval(`(() => {
    const mq = document.getElementById('cards-2');
    const focused = document.activeElement?.closest('.card');
    const mqR = mq.getBoundingClientRect();
    const cR = focused?.getBoundingClientRect();
    return {
      scrollLeft: mq.scrollLeft,
      hasFocus: Boolean(focused),
      inBounds: Boolean(cR && cR.left >= mqR.left - 2 && cR.right <= mqR.right + 2),
    };
  })()`);
  assert.equal(focusCheck.scrollLeft, 0, 'Focusing marquee card must keep mq.scrollLeft === 0');
  assert.ok(focusCheck.hasFocus && focusCheck.inBounds, 'Focused marquee card was not framed inside #cards-2');

  // Normal pointer click on marquee card navigates to /work/:slug
  const clickCard = await cdp.eval(`(() => {
    const mq = document.getElementById('cards-2');
    mq.scrollIntoView({ behavior: 'instant', block: 'center' });
    const cards = Array.from(mq.querySelectorAll('.card'));
    let best = cards[0];
    let bestVis = -1;
    for (const c of cards) {
      const r = c.getBoundingClientRect();
      const vis = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0));
      if (vis > bestVis) {
        bestVis = vis;
        best = c;
      }
    }
    const r = best.getBoundingClientRect();
    const visLeft = Math.max(r.left, 0);
    const visRight = Math.min(r.right, innerWidth);
    return {
      x: (visLeft + visRight) / 2,
      y: r.top + r.height / 2,
      href: best.getAttribute('href'),
    };
  })()`);
  await cdp.clickMouse(clickCard.x, clickCard.y);
  await cdp.waitUntil(
    () => cdp.eval(`location.pathname === ${JSON.stringify(clickCard.href)}`),
    5000,
    60,
    `navigation to ${clickCard.href}`
  );
  await sleep(450);

  // Navigate back to '/' and confirm no duplicate #peek
  await cdp.eval(`history.back()`);
  await waitForHomeReady(cdp);
  const peekCountAfterReturn = await cdp.eval(`document.querySelectorAll('#peek').length`);
  assert.equal(
    peekCountAfterReturn,
    1,
    `Expected exactly 1 #peek element after returning to '/', found ${peekCountAfterReturn}`
  );

  // #list title size (3.4rem = 54.4px) & cursor .peek over lower row near #labs
  const listMetrics = await cdp.eval(`(() => {
    const rows = Array.from(document.querySelectorAll('#list .item'));
    const titleEl = rows[0]?.querySelector('.t');
    const fontSize = titleEl ? parseFloat(getComputedStyle(titleEl).fontSize) : 0;
    const lastBtn = rows[rows.length - 1]?.querySelector('button');
    lastBtn?.scrollIntoView({ behavior: 'instant', block: 'center' });
    const r = lastBtn?.getBoundingClientRect();
    const peek = document.getElementById('peek');
    return {
      rowCount: rows.length,
      fontSize,
      peekInBody: peek?.parentElement === document.body,
      lastSlug: rows[rows.length - 1]?.getAttribute('data-slug') || '',
      hoverX: r ? r.left + r.width * 0.35 : 0,
      hoverY: r ? r.top + r.height * 0.5 : 0,
    };
  })()`);

  assert.equal(listMetrics.rowCount, PROJECTS.length, `Expected ${PROJECTS.length} #list rows`);
  assert.ok(
    Math.abs(listMetrics.fontSize - LIST_TITLE_EXPECTED_PX) <= 1.5,
    `Expected #list .item .t fontSize ~${LIST_TITLE_EXPECTED_PX}px (3.4rem), got ${listMetrics.fontSize}px`
  );
  assert.ok(listMetrics.peekInBody, '#peek should be mounted directly on document.body');

  // Allow scrollIntoView's asynchronous window scroll event to settle before hovering
  await sleep(100);
  await cdp.moveMouse(listMetrics.hoverX, listMetrics.hoverY);
  await sleep(220);
  const peekState = await cdp.eval(`(() => {
    const peek = document.getElementById('peek');
    const labs = document.getElementById('labs');
    const tag = document.getElementById('peek-tag');
    const st = getComputedStyle(peek);
    const labsZ = labs ? parseInt(getComputedStyle(labs).zIndex, 10) || 0 : 0;
    const pr = peek.getBoundingClientRect();
    return {
      hasOn: peek.classList.contains('on'),
      opacity: parseFloat(st.opacity),
      zIndex: parseInt(st.zIndex, 10) || 0,
      labsZ,
      width: pr.width,
      height: pr.height,
      inViewport: pr.left >= 0 && pr.top >= 0 && pr.right <= innerWidth && pr.bottom <= innerHeight,
      tagText: (tag?.textContent || '').trim(),
    };
  })()`);
  assert.ok(peekState.hasOn, 'Hovering #list row button should add .on to #peek');
  assert.ok(peekState.opacity > 0.9, `Expected #peek opacity > 0.9 when .on, got ${peekState.opacity}`);
  assert.ok(
    peekState.zIndex > peekState.labsZ,
    `#peek z-index (${peekState.zIndex}) must exceed #labs z-index (${peekState.labsZ})`
  );
  assert.ok(peekState.width >= 280 && peekState.height >= 200, `Unexpected #peek dimensions ${peekState.width}x${peekState.height}`);
  assert.ok(peekState.inViewport, '#peek bounding rect must stay clamped inside viewport');
  assert.ok(peekState.tagText.length > 0, '#peek-tag must update with non-empty text');

  // Click #list row button -> toggles aria-expanded="true", reveals .detail, hides #peek, does NOT navigate
  const firstRowBtn = await cdp.eval(`(() => {
    const btn = document.querySelector('#list .item > button');
    btn.scrollIntoView({ behavior: 'instant', block: 'center' });
    const r = btn.getBoundingClientRect();
    return {
      slug: btn.closest('.item').getAttribute('data-slug'),
      x: r.left + r.width * 0.25,
      y: r.top + r.height * 0.5,
    };
  })()`);
  await sleep(60);
  await cdp.clickMouse(firstRowBtn.x, firstRowBtn.y);
  await sleep(120);

  const expandedState = await cdp.eval(`(() => {
    const targetSlug = ${JSON.stringify(firstRowBtn.slug)};
    const item = Array.from(document.querySelectorAll('#list .item')).find(
      (el) => el.getAttribute('data-slug') === targetSlug
    );
    const btn = item.querySelector(':scope > button');
    const detail = item.querySelector(':scope > .detail');
    const link = detail?.querySelector('a[href^="/work/"]');
    const linkRect = link?.getBoundingClientRect();
    const peek = document.getElementById('peek');
    return {
      pathname: location.pathname,
      expanded: btn.getAttribute('aria-expanded'),
      detailHidden: detail.hidden,
      detailDisplay: getComputedStyle(detail).display,
      detailHeight: detail.getBoundingClientRect().height,
      peekOn: peek.classList.contains('on'),
      linkHref: link?.getAttribute('href') || '',
      linkX: linkRect ? linkRect.left + linkRect.width / 2 : 0,
      linkY: linkRect ? linkRect.top + linkRect.height / 2 : 0,
    };
  })()`);

  assert.equal(expandedState.pathname, '/', 'Clicking #list row must NOT navigate immediately');
  assert.equal(expandedState.expanded, 'true', 'Row button should have aria-expanded="true"');
  assert.equal(expandedState.detailHidden, false, '.detail should not be hidden when expanded');
  assert.notEqual(expandedState.detailDisplay, 'none', '.detail display must not be none');
  assert.ok(expandedState.detailHeight > 40, '.detail height should be > 40px when expanded');
  assert.equal(expandedState.peekOn, false, '#peek should hide when row is clicked');
  assert.equal(expandedState.linkHref, `/work/${firstRowBtn.slug}`);

  // Click <a href="/work/:slug"> inside .detail -> navigates to /work/:slug
  await cdp.clickMouse(expandedState.linkX, expandedState.linkY);
  await cdp.waitUntil(
    () => cdp.eval(`location.pathname === ${JSON.stringify(expandedState.linkHref)}`),
    5000,
    60,
    `case study link navigation (${expandedState.linkHref})`
  );
  await sleep(450);

  // Return to '/' and test category filtering + accordion reset
  await cdp.eval(`history.back()`);
  await waitForHomeReady(cdp);
  const peekCountAfterSecondReturn = await cdp.eval(`document.querySelectorAll('#peek').length`);
  assert.equal(peekCountAfterSecondReturn, 1, 'No duplicate #peek on second return to /');

  // Expand first row before filtering to confirm filter resets expanded .detail
  await cdp.eval(`(() => {
    const btn = document.querySelector('#list .item > button');
    btn.scrollIntoView({ behavior: 'instant', block: 'center' });
  })()`);
  const rowClickCoords = await cdp.eval(`(() => {
    const r = document.querySelector('#list .item > button').getBoundingClientRect();
    return { x: r.left + r.width * 0.25, y: r.top + r.height * 0.5 };
  })()`);
  await cdp.clickMouse(rowClickCoords.x, rowClickCoords.y);
  await sleep(80);
  assert.equal(
    await cdp.eval(`document.querySelector('#list .item > button').getAttribute('aria-expanded')`),
    'true'
  );

  for (const cat of ['AI / ML', 'Backend', 'All']) {
    const expectedCount = countProjectsByCategory(cat);
    assert.ok(PROJECT_CATEGORIES.includes(cat));
    const pillCoords = await cdp.eval(`(() => {
      const targetCat = ${JSON.stringify(cat)};
      const pill = Array.from(document.querySelectorAll('#home-filter-group .filter-pill')).find(
        (el) => el.getAttribute('data-filter') === targetCat
      );
      pill.scrollIntoView({ behavior: 'instant', block: 'center' });
      const r = pill.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    await cdp.clickMouse(pillCoords.x, pillCoords.y);
    await sleep(100);
    const filterResult = await cdp.eval(`(() => {
      const rows = document.querySelectorAll('#list .item');
      const expanded = document.querySelectorAll('#list .item > button[aria-expanded="true"]').length;
      const active = document.querySelector('#home-filter-group .filter-pill[aria-pressed="true"]')?.getAttribute('data-filter');
      return { count: rows.length, expanded, active };
    })()`);
    assert.equal(
      filterResult.count,
      expectedCount,
      `Filter "${cat}" expected ${expectedCount} rows, got ${filterResult.count}`
    );
    assert.equal(filterResult.active, cat, `Active filter pill mismatch for "${cat}"`);
    assert.equal(filterResult.expanded, 0, `Filter "${cat}" should reset expanded .detail panels`);
  }

  errorTracker.assertClean('Desktop 1440x900');
  console.log('   PASS: Desktop 1440x900 checks.');
};

const runMobileChecks = async (cdp, baseUrl, errorTracker) => {
  console.log('3. Running Mobile (390x844, touch/coarse) acceptance & regression checks...');
  await cdp.setViewport({ width: 390, height: 844, mobile: true, hasTouch: true });
  errorTracker.reset();
  await cdp.navigate(`${baseUrl}/`);
  await waitForHomeReady(cdp);

  const mobileLayout = await cdp.eval(`(() => {
    const hoverNone = matchMedia('(hover: none)').matches;
    const coarse = matchMedia('(pointer: coarse)').matches;
    const scrollWidth = document.documentElement.scrollWidth;
    const clientWidth = document.documentElement.clientWidth;

    const inspectCardOverlaps = (mqId) => {
      const mq = document.getElementById(mqId);
      const cards = Array.from(mq.querySelectorAll('.card')).slice(0, 5);
      return cards.map((card) => {
        const cr = card.getBoundingClientRect();
        const tag = card.querySelector('.tag-live')?.getBoundingClientRect() || null;
        const go = card.querySelector('.go')?.getBoundingClientRect() || null;
        const ovh = card.querySelector('.ov-h')?.getBoundingClientRect() || null;
        const rectObj = (r) => (r ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height } : null);
        return {
          href: card.getAttribute('href'),
          cardWidth: cr.width,
          tag: rectObj(tag),
          go: rectObj(go),
          ovh: rectObj(ovh),
        };
      });
    };

    return {
      hoverNone,
      coarse,
      scrollWidth,
      clientWidth,
      cards2: inspectCardOverlaps('cards-2'),
      cards3: inspectCardOverlaps('cards-3'),
    };
  })()`);

  assert.ok(
    mobileLayout.scrollWidth <= mobileLayout.clientWidth,
    `Mobile horizontal overflow: scrollWidth=${mobileLayout.scrollWidth} > clientWidth=${mobileLayout.clientWidth}`
  );

  for (const [mqId, cards] of [
    ['cards-2', mobileLayout.cards2],
    ['cards-3', mobileLayout.cards3],
  ]) {
    for (const c of cards) {
      assert.ok(c.cardWidth <= 390, `#${mqId} card ${c.href} exceeds 390px width (${c.cardWidth}px)`);
      assert.ok(c.go && c.ovh, `#${mqId} card ${c.href} missing .go or .ov-h`);
      assert.ok(
        !rectsOverlap(c.ovh, c.go, 1),
        `#${mqId} mobile overlap between .ov-h (${JSON.stringify(c.ovh)}) and .go (${JSON.stringify(c.go)}) on ${c.href}`
      );
      if (c.tag) {
        assert.ok(
          !rectsOverlap(c.tag, c.ovh, 1),
          `#${mqId} mobile overlap between .tag-live and .ov-h on ${c.href}`
        );
        assert.ok(
          !rectsOverlap(c.tag, c.go, 1),
          `#${mqId} mobile overlap between .tag-live and .go on ${c.href}`
        );
      }
    }
  }

  // Mobile #list rows, touch tap -> .detail expands, #peek stays inactive, zero overflow
  const mobileRow = await cdp.eval(`(() => {
    const item = document.querySelector('#list .item');
    const btn = item.querySelector(':scope > button');
    btn.scrollIntoView({ behavior: 'instant', block: 'center' });
    const br = btn.getBoundingClientRect();
    const t = btn.querySelector('.t');
    const d = btn.querySelector('.d');
    return {
      slug: item.getAttribute('data-slug'),
      tRight: t.getBoundingClientRect().right,
      dDisplay: d ? getComputedStyle(d).display : 'none',
      x: br.left + br.width * 0.35,
      y: br.top + br.height * 0.5,
    };
  })()`);
  assert.ok(mobileRow.tRight <= 390, `Mobile #list row title overflows 390px (${mobileRow.tRight})`);
  assert.equal(mobileRow.dDisplay, 'none', 'Mobile #list row subtitle (.d) should be hidden at 390px');

  await cdp.tapTouch(mobileRow.x, mobileRow.y);
  await sleep(160);

  const mobileAfterTap = await cdp.eval(`(() => {
    const targetSlug = ${JSON.stringify(mobileRow.slug)};
    const item = Array.from(document.querySelectorAll('#list .item')).find(
      (el) => el.getAttribute('data-slug') === targetSlug
    );
    const btn = item.querySelector(':scope > button');
    const detail = item.querySelector(':scope > .detail');
    const peek = document.getElementById('peek');
    return {
      expanded: btn.getAttribute('aria-expanded'),
      detailHidden: detail.hidden,
      detailHeight: detail.getBoundingClientRect().height,
      peekOn: peek.classList.contains('on'),
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    };
  })()`);
  assert.equal(mobileAfterTap.expanded, 'true', 'Mobile touch tap should expand #list .detail');
  assert.equal(mobileAfterTap.detailHidden, false);
  assert.ok(mobileAfterTap.detailHeight > 40);
  assert.equal(mobileAfterTap.peekOn, false, '#peek must NOT activate on touch/coarse pointer');
  assert.ok(
    mobileAfterTap.scrollWidth <= mobileAfterTap.clientWidth,
    `Mobile expanded .detail caused overflow: ${mobileAfterTap.scrollWidth} > ${mobileAfterTap.clientWidth}`
  );

  errorTracker.assertClean('Mobile 390x844');
  console.log(
    `   PASS: Mobile 390x844 checks (hover:none=${mobileLayout.hoverNone}, pointer:coarse=${mobileLayout.coarse}).`
  );
};

const runReferenceCheck = async (cdp) => {
  const refUrl = 'https://www.joseadrianbuctuanon.dev/';
  console.log(`4. Capturing reference check against ${refUrl}...`);
  await cdp.setViewport({ width: 1440, height: 900, mobile: false, hasTouch: false });
  try {
    await cdp.navigate(refUrl, 12000);
    await cdp.waitUntil(
      () => cdp.eval(`Boolean(document.querySelector('#cards-2 .card') && document.querySelector('#list'))`),
      6000,
      100,
      'jab.dev reference DOM'
    );
    const metrics = await cdp.eval(`(() => {
      const c2 = document.querySelector('#cards-2 .card');
      const c3 = document.querySelector('#cards-3 .card');
      const lt = document.querySelector('#list .item .t, #list .t');
      const peek = document.querySelector('.peek, #peek');
      const ov = document.querySelector('#cards-2 .ov');
      const go = document.querySelector('#cards-2 .go');
      return {
        c2Width: c2 ? c2.getBoundingClientRect().width : 0,
        c3Width: c3 ? c3.getBoundingClientRect().width : 0,
        listTitlePx: lt ? parseFloat(getComputedStyle(lt).fontSize) : 0,
        hasPeek: Boolean(peek),
        hasOv: Boolean(ov),
        hasGo: Boolean(go),
      };
    })()`);
    console.log(
      `   PASS: Reference jab.dev metrics -> #cards-2=${metrics.c2Width.toFixed(1)}px, #cards-3=${metrics.c3Width.toFixed(1)}px, #list .t=${metrics.listTitlePx.toFixed(1)}px, peek=${metrics.hasPeek}, ov=${metrics.hasOv}, go=${metrics.hasGo}`
    );
  } catch (err) {
    console.log(`   [REF-SKIP] Network/external reference check skipped (${err.message})`);
  }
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
    await runReferenceCheck(cdp);

    console.log('ALL SEGMENT 5 ACCEPTANCE & REGRESSION CHECKS PASSED.');
  } finally {
    if (browser) await browser.cleanup();
    server.cleanup();
  }
};

main().catch((err) => {
  console.error('SEGMENT 5 TEST FAILURE:', err);
  process.exitCode = 1;
});
