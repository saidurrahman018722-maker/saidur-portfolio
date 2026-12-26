import { PROFILE } from '../data/profile.js';
import { CAPABILITIES } from '../data/capabilities.js';
import {
  PROJECTS,
  PROJECT_CATEGORIES,
  countProjectsByCategory,
  getProjectBySlug,
} from '../data/projects.js';
import { LABS } from '../data/labs.js';
import {
  glyph,
  renderHeroGlyph,
  renderEmoGlyph,
  renderGlyphSwapHeading,
  renderLabTechIcon,
  renderSkillLogo,
  renderStamp,
  renderVoxelProp,
  SPIN_GLYPHS,
  SWAP_GLYPHS,
  escapeHtml,
} from '../components/glyphs.js';
import { renderCover, renderLabPreview } from '../components/visuals.js';

const MARQUEE_ROW_ONE_SLUGS = [
  'chatwave',
  'arknights-cv',
  'night-watch',
  'doraemon-shinchan-cv',
  'apple-3d-showcase',
];

const MARQUEE_ROW_TWO_SLUGS = [
  'shopnest',
  'kafka-commerce',
  'banking-ledger',
  'movie-watchlist-api',
  'agency-studio',
];

const scrambleYear = (el, targetYear) => {
  const digits = '0123456789';
  let frame = 0;
  clearInterval(el._scrambleTimer);
  el._scrambleTimer = setInterval(() => {
    frame += 1;
    if (frame > 8) {
      clearInterval(el._scrambleTimer);
      el._scrambleTimer = 0;
      el.textContent = targetYear;
      return;
    }
    el.textContent = targetYear
      .split('')
      .map((ch, i) => (frame > i * 2 ? ch : digits[Math.floor(Math.random() * 10)]))
      .join('');
  }, 32);
};

const renderSplitTitle = (title) => {
  let charIdx = 0;
  return String(title)
    .trim()
    .split(/\s+/)
    .map((word) => {
      const chars = [...word]
        .map((ch) => `<span class="ch" style="--i:${charIdx++}">${escapeHtml(ch)}</span>`)
        .join('');
      return `<span class="cw">${chars}</span>`;
    })
    .join(' ');
};

const renderMarqueeMedia = (cover, title) => {
  const html = renderCover(cover, title);
  return cover.type === 'image' ? html.replace('<img ', '<img draggable="false" ') : html;
};

const renderMarqueeCard = (p, isDuplicate = false) => {
  const slug = escapeHtml(p.slug);
  const dupAttrs = isDuplicate
    ? ' aria-hidden="true" tabindex="-1"'
    : ` aria-label="${escapeHtml(p.title)} — ${escapeHtml(p.subtitle)}"`;

  return `
    <a class="card" href="/work/${slug}" data-route draggable="false"${dupAttrs}>
      <div class="media">
        ${renderMarqueeMedia(p.cover, p.title)}
        ${p.live ? '<span class="tag-live" aria-hidden="true"><i aria-hidden="true"></i>Live</span>' : ''}
        <div class="ov" aria-hidden="true">
          <div class="ov-h">
            <span class="ov-t">${renderSplitTitle(p.title)}</span>
            <span class="ov-y">${escapeHtml(p.year)}</span>
          </div>
          <p class="ov-d">${escapeHtml(p.summary)}</p>
          <span class="pill pill-line ov-c">${escapeHtml(p.subtitle)}</span>
        </div>
        <span class="go" aria-hidden="true">
          <svg class="arr" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M4 12 12 4M5 4h7v7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </span>
      </div>
    </a>
  `;
};

const renderListRows = (list) =>
  list
    .map((p) => {
      const slug = escapeHtml(p.slug);
      const stackText = (p.tech || []).slice(0, 4).join(' · ');
      return `
        <div class="item${p.live ? ' live' : ''}" data-slug="${slug}">
          <button
            type="button"
            class="row-toggle"
            data-slug="${slug}"
            data-year="${escapeHtml(p.year)}"
            aria-expanded="false"
            aria-controls="detail-${slug}"
          >
            <span class="t">${escapeHtml(p.title)}</span>
            <span class="d">${escapeHtml(p.subtitle)}</span>
            <span class="y">${escapeHtml(p.year)}</span>
            <svg class="arr" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M7 17L17 7M17 7H8M17 7v9" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
          <div class="detail" id="detail-${slug}" hidden>
            <div class="detail-inner">
              <p class="detail-summary">${escapeHtml(p.summary)}</p>
              <dl class="detail-meta">
                <div>
                  <dt>Role</dt>
                  <dd>${escapeHtml(p.role)}</dd>
                </div>
                <div>
                  <dt>Industry</dt>
                  <dd>${escapeHtml(p.industry)}</dd>
                </div>
                <div>
                  <dt>Stack</dt>
                  <dd>${escapeHtml(stackText)}</dd>
                </div>
              </dl>
              <div class="detail-actions">
                <a href="/work/${slug}" data-route class="pill pill-solid pill--sm">Read case study ↗</a>
                ${
                  p.liveUrl
                    ? `<a href="${escapeHtml(p.liveUrl)}" target="_blank" rel="noopener noreferrer" class="pill pill-line pill--sm">Live Demo ↗</a>`
                    : ''
                }
                ${
                  p.repoUrl
                    ? `<a href="${escapeHtml(p.repoUrl)}" target="_blank" rel="noopener noreferrer" class="pill pill-line pill--sm">GitHub ↗</a>`
                    : ''
                }
              </div>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

const initDraggableMarquee = (mq, { reverse = false, speed = 0.7 } = {}, cleanups = []) => {
  const track = mq?.querySelector('.mq-track');
  if (!mq || !track) return;

  const DRAG_THRESHOLD = 6;
  const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const cards = Array.from(track.querySelectorAll('.card'));
  const half = Math.floor(cards.length / 2);

  let disposed = false;
  let loopWidth = 0;
  let x = 0;
  let vx = 0;
  let hovered = false;
  let focused = false;
  let tracking = false;
  let didDrag = false;
  let suppressClick = false;
  let suppressTimer = 0;
  let activePointerId = null;
  let lastPointerCard = null;
  let lastActiveInMq = null;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastMoveTime = 0;
  let rafId = 0;
  let lastFrameTime = performance.now();

  const normalizeX = (val) => {
    if (loopWidth <= 0) return 0;
    let n = ((val % loopWidth) + loopWidth) % loopWidth;
    if (n > 0) n -= loopWidth;
    return n === 0 ? 0 : n;
  };

  const applyTransform = () => {
    track.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
  };

  const measureLoop = () => {
    if (disposed) return;
    if (half > 0 && cards[half] && cards[0]) {
      const diff = cards[half].offsetLeft - cards[0].offsetLeft;
      if (diff > 0) {
        loopWidth = diff;
        x = normalizeX(x);
        applyTransform();
        return;
      }
    }
    const sw = track.scrollWidth;
    if (sw > 0) {
      loopWidth = sw / 2;
      x = normalizeX(x);
      applyTransform();
    }
  };

  const detachWindowDragListeners = () => {
    window.removeEventListener('pointermove', onWindowPointerMove);
    window.removeEventListener('pointerup', onWindowPointerEnd);
    window.removeEventListener('pointercancel', onWindowPointerEnd);
  };

  const onWindowPointerMove = (e) => {
    if (!tracking || e.pointerId !== activePointerId) return;

    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    if (!didDrag) {
      if (Math.abs(dy) > DRAG_THRESHOLD && Math.abs(dy) > Math.abs(dx)) {
        tracking = false;
        activePointerId = null;
        detachWindowDragListeners();
        return;
      }
      if (Math.abs(dx) > DRAG_THRESHOLD && Math.abs(dx) >= Math.abs(dy)) {
        didDrag = true;
        mq.classList.add('is-drag');
        try {
          mq.setPointerCapture?.(e.pointerId);
        } catch {
          // Ignore pointer capture errors on synthetic/unsupported targets
        }
        lastX = e.clientX;
        lastMoveTime = performance.now();
      } else {
        return;
      }
    }

    const now = performance.now();
    const dt = Math.max(1, now - lastMoveTime);
    const stepX = e.clientX - lastX;
    const instVx = (stepX / dt) * 16.667;
    vx = vx * 0.55 + instVx * 0.45;
    lastX = e.clientX;
    lastMoveTime = now;

    x = normalizeX(x + stepX);
    applyTransform();
  };

  const onWindowPointerEnd = (e) => {
    if (!tracking || e.pointerId !== activePointerId) return;

    tracking = false;
    activePointerId = null;
    detachWindowDragListeners();

    if (didDrag) {
      try {
        if (mq.hasPointerCapture?.(e.pointerId)) {
          mq.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore pointer capture release errors
      }
      mq.classList.remove('is-drag');
      didDrag = false;

      vx = mqReduce.matches ? 0 : Math.max(-36, Math.min(36, vx));

      suppressClick = true;
      clearTimeout(suppressTimer);
      suppressTimer = setTimeout(() => {
        suppressClick = false;
        suppressTimer = 0;
      }, 0);
    }
  };

  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    if (tracking) {
      detachWindowDragListeners();
    }

    tracking = true;
    didDrag = false;
    activePointerId = e.pointerId;
    lastPointerCard = e.target.closest('.card');
    startX = e.clientX;
    startY = e.clientY;
    lastX = e.clientX;
    lastMoveTime = performance.now();
    vx = 0;

    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', onWindowPointerEnd);
    window.addEventListener('pointercancel', onWindowPointerEnd);
  };

  const onClickCapture = (e) => {
    if (!suppressClick) return;
    e.preventDefault();
    e.stopPropagation();
    suppressClick = false;
    clearTimeout(suppressTimer);
    suppressTimer = 0;
  };

  const onDragStart = (e) => {
    e.preventDefault();
  };

  const onPointerEnter = (e) => {
    if (e.pointerType === 'touch') return;
    hovered = true;
  };

  const onPointerLeave = () => {
    hovered = false;
  };

  const frameFocusedCard = (card) => {
    if (disposed || !card || loopWidth <= 0) return;
    mq.scrollLeft = 0;
    const mqRect = mq.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const pad = Math.min(24, Math.max(0, (mqRect.width - cardRect.width) / 2));
    if (cardRect.left < mqRect.left) {
      const targetX = Math.min(0, x + (mqRect.left + pad - cardRect.left));
      x = normalizeX(targetX);
      applyTransform();
    } else if (cardRect.right > mqRect.right) {
      x = normalizeX(x + (mqRect.right - pad - cardRect.right));
      applyTransform();
    }
  };

  let focusRaf = 0;
  const onFocusIn = (e) => {
    focused = true;
    mq.scrollLeft = 0;
    const fromPointer = tracking;
    const card = e.target.closest('.card');
    lastActiveInMq = card;
    cancelAnimationFrame(focusRaf);
    focusRaf = requestAnimationFrame(() => {
      if (disposed) return;
      mq.scrollLeft = 0;
      if (tracking || fromPointer) return;
      frameFocusedCard(card);
    });
  };

  const onFocusOut = (e) => {
    if (!e.relatedTarget || !mq.contains(e.relatedTarget)) {
      focused = false;
      lastActiveInMq = null;
      lastPointerCard = null;
    }
  };

  const tick = (now) => {
    if (disposed) return;
    const dtScale = Math.min(2.5, Math.max(0.25, (now - lastFrameTime) / 16.667));
    lastFrameTime = now;

    if (loopWidth <= 0) {
      measureLoop();
    }

    // Fallback for programmatic .focus() when document.hasFocus() is false (no focusin event)
    const activeEl = document.activeElement;
    const activeCardInMq = activeEl && mq.contains(activeEl) ? activeEl.closest('.card') : null;
    if (activeCardInMq) {
      if (activeCardInMq !== lastActiveInMq) {
        lastActiveInMq = activeCardInMq;
        if (!tracking && activeCardInMq !== lastPointerCard) {
          focused = true;
          frameFocusedCard(activeCardInMq);
        }
      }
    } else if (lastActiveInMq !== null) {
      lastActiveInMq = null;
      lastPointerCard = null;
      focused = false;
    }

    if (loopWidth > 0 && !didDrag) {
      if (mqReduce.matches) {
        vx = 0;
      } else if (Math.abs(vx) > 0.15) {
        x = normalizeX(x + vx * dtScale);
        vx *= Math.pow(0.92, dtScale);
        if (Math.abs(vx) <= 0.15) vx = 0;
        applyTransform();
      } else if (!hovered && !focused && !tracking && !document.hidden) {
        const dir = reverse ? speed : -speed;
        x = normalizeX(x + dir * dtScale);
        applyTransform();
      }
    }

    rafId = requestAnimationFrame(tick);
  };

  measureLoop();
  document.fonts?.ready?.then(() => {
    if (!disposed) measureLoop();
  });

  let ro = null;
  if ('ResizeObserver' in window) {
    ro = new ResizeObserver(() => measureLoop());
    ro.observe(track);
  }

  mq.addEventListener('pointerdown', onPointerDown);
  mq.addEventListener('click', onClickCapture, { capture: true });
  mq.addEventListener('dragstart', onDragStart);
  mq.addEventListener('pointerenter', onPointerEnter);
  mq.addEventListener('pointerleave', onPointerLeave);
  mq.addEventListener('focusin', onFocusIn);
  mq.addEventListener('focusout', onFocusOut);
  window.addEventListener('resize', measureLoop, { passive: true });

  rafId = requestAnimationFrame(tick);

  cleanups.push(() => {
    disposed = true;
    cancelAnimationFrame(rafId);
    cancelAnimationFrame(focusRaf);
    clearTimeout(suppressTimer);
    detachWindowDragListeners();
    ro?.disconnect();
    mq.classList.remove('is-drag');
    mq.removeEventListener('pointerdown', onPointerDown);
    mq.removeEventListener('click', onClickCapture, { capture: true });
    mq.removeEventListener('dragstart', onDragStart);
    mq.removeEventListener('pointerenter', onPointerEnter);
    mq.removeEventListener('pointerleave', onPointerLeave);
    mq.removeEventListener('focusin', onFocusIn);
    mq.removeEventListener('focusout', onFocusOut);
    window.removeEventListener('resize', measureLoop);
  });
};

export const renderHome = () => {
  const rowOneProjects = MARQUEE_ROW_ONE_SLUGS.map(getProjectBySlug).filter(Boolean);
  const rowTwoProjects = MARQUEE_ROW_TWO_SLUGS.map(getProjectBySlug).filter(Boolean);
  const skillsTrackMarkup = PROFILE.skillsStrip
    .map((skill) => `<li>${renderSkillLogo(skill)}<span>${escapeHtml(skill)}</span></li>`)
    .join('');

  const repeatedWaveMarkup = escapeHtml(PROFILE.waveText.repeat(3)).replaceAll(
    '✳',
    '<tspan class="wave-seps" fill="var(--signal)">✳</tspan>'
  );

  const html = `
    <!-- 1. Hero -->
    <section class="hero">
      <div class="container">
        <p class="intro">
          <b>${escapeHtml(PROFILE.name)}</b>
          <span class="muted">${escapeHtml(PROFILE.role)}</span>
        </p>
        <div class="hero-main">
          <div class="hero-copy">
            <h1 class="disp">
              <span class="hero-line">Real systems. ${renderHeroGlyph('sqcirc')}</span>
              <span class="hero-line ind">Real products. ${renderHeroGlyph('burst', { spin: true })}</span>
              <span class="hero-line">A real <span class="rot" aria-hidden="true"><span class="rot-w">builder</span></span><span class="sr-only">builder, engineer, architect and developer</span><span class="sig">.</span> ${renderHeroGlyph('clover')}</span>
            </h1>
            <p class="say">
              Building real-time messaging platforms ${renderHeroGlyph('cross', { spin: true })}, distributed Kafka services ${renderHeroGlyph('orbit', { spin: true })}, fintech APIs &amp; computer vision apps ${renderHeroGlyph('tri', { spin: true })}.
            </p>
            <div class="links">
              <a href="#work" class="pill pill-lg pill-solid">
                <span>View selected work</span>
                <span class="pill__arrow" aria-hidden="true">${glyph('arrowNe')}</span>
              </a>
              <a href="/inquire" data-route class="pill pill-lg pill-line">Tell me about your project or role</a>
            </div>
            <div class="hero-cast">
              <a href="/about" data-route class="cast-bubble hc-tip">
                <span>About Saidur</span>
                <span aria-hidden="true" style="width:15px;height:15px;display:inline-flex">${glyph('arrowNe')}</span>
              </a>
              <img class="hero-cast__img" src="/assets/hero_character.png" alt="3D illustration of Saidur Rahman building systems with a floating laptop" />
            </div>
          </div>
          <div class="hero-figure">
            <div class="hero-figure__art">
              <img class="hero-figure__img" src="/assets/hero_character.png" alt="3D illustration of Saidur Rahman building systems with a floating laptop" />
            </div>
            ${renderStamp('AVAILABLE FOR WORK ✳ BANGLADESH GMT+6 ✳ ', {
              id: 'hero-stamp-path',
              href: '/inquire',
              icon: 'arrowNe',
              label: 'Start a conversation with Saidur',
              variant: 'ring',
              fullRing: true,
            })}
          </div>
        </div>
      </div>
    </section>

    <!-- 2. Curved Wave Ribbon Ticker -->
    <section class="wave x" aria-label="Core engineering disciplines">
      <svg viewBox="0 0 1440 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <path id="wave-ribbon-path" d="M -260 110 Q 100 35 460 110 T 1180 110 T 1900 110 T 2620 110" />
        </defs>
        <path class="wave-guide" d="M -260 110 Q 100 35 460 110 T 1180 110 T 1900 110 T 2620 110" />
        <text>
          <textPath id="wave-textpath" href="#wave-ribbon-path" startOffset="0%">
            ${repeatedWaveMarkup}
          </textPath>
        </text>
      </svg>
    </section>

    <!-- 3. Scroll-Pinned Kinetic Statement (Ink <-> Lime Inversion) -->
    <section id="statement" class="sec statement x">
      <div class="kt" data-theme="ink">
        <div class="k-fx" data-fx="burst" style="color:#c7ff3e" aria-hidden="true"><svg viewBox="0 0 100 100" focusable="false" aria-hidden="true"><use href="#g-burst" /></svg></div>
        <div class="k-fx" data-fx="spark" style="color:#10110f" aria-hidden="true"><svg viewBox="0 0 100 100" focusable="false" aria-hidden="true"><use href="#g-spark" /></svg></div>
        <div class="k-fx" data-fx="pinwheel" style="color:#c7ff3e" aria-hidden="true"><svg viewBox="0 0 100 100" focusable="false" aria-hidden="true"><use href="#g-pinwheel" /></svg></div>
        <div class="k-iris" aria-hidden="true"></div>
        <div class="k-vox" aria-hidden="true">
          <div class="kv" data-b="-1" data-r="-12" data-depth="mid" style="left:16%;top:82%;--x:16%;--y:82%;--s:1.1;--r:-12">${renderVoxelProp('computer')}</div>
          <div class="kv" data-b="-1" data-r="10" data-depth="far" style="left:84%;top:17%;--x:84%;--y:17%;--s:0.9;--r:10">${renderVoxelProp('code')}</div>
          <div class="kv" data-b="1" data-r="-8" data-depth="near" style="left:80%;top:83%;--x:80%;--y:83%;--s:1.0;--r:-8">${renderVoxelProp('cursor')}</div>
          <div class="kv" data-b="1" data-r="12" data-depth="far" style="left:18%;top:17%;--x:18%;--y:17%;--s:0.8;--r:12">${renderVoxelProp('sparkle')}</div>
          <div class="kv" data-b="2" data-r="-14" data-depth="mid" style="left:22%;top:83%;--x:22%;--y:83%;--s:1.1;--r:-14">${renderVoxelProp('bolt')}</div>
          <div class="kv" data-b="3" data-r="8" data-depth="near" style="left:82%;top:83%;--x:82%;--y:83%;--s:1.0;--r:8">${renderVoxelProp('coffee')}</div>
          <div class="kv" data-b="4" data-r="-10" data-depth="mid" style="left:16%;top:17%;--x:16%;--y:17%;--s:0.9;--r:-10">${renderVoxelProp('heart')}</div>
          <div class="kv" data-b="6" data-r="14" data-depth="far" style="left:84%;top:17%;--x:84%;--y:17%;--s:0.9;--r:14">${renderVoxelProp('sparkle')}</div>
          <div class="kv" data-b="6" data-r="-12" data-depth="mid" style="left:18%;top:83%;--x:18%;--y:83%;--s:0.9;--r:-12">${renderVoxelProp('cursor')}</div>
          <div class="kv" data-b="8" data-r="-20" data-depth="near" style="left:82%;top:82%;--x:82%;--y:82%;--s:1.1;--r:-20">${renderVoxelProp('rocket')}</div>
          <div class="kv" data-b="9" data-r="10" data-depth="far" style="left:16%;top:17%;--x:16%;--y:17%;--s:1.0;--r:10">${renderVoxelProp('bolt')}</div>
          <div class="kv" data-b="9" data-r="-8" data-depth="mid" style="left:86%;top:83%;--x:86%;--y:83%;--s:0.8;--r:-8">${renderVoxelProp('sparkle')}</div>
        </div>
        <div class="quote">
          <h2 id="statement-h" class="qx" aria-label="I build what I notice, fix what slows people down, and judge it by impact.">
            <span><span class="w" data-k="i" aria-hidden="true"><span class="c">I</span></span> </span><span><span class="w" data-k="build" aria-hidden="true"><span class="c">b</span><span class="c">u</span><span class="c">i</span><span class="c">l</span><span class="c">d</span></span> </span><span><span class="w ac-sh" data-k="burst" aria-hidden="true"><svg class="gl spin" viewBox="0 0 100 100" focusable="false" aria-hidden="true"><use href="#g-burst" /></svg></span> </span><span><span class="w" data-k="what" aria-hidden="true"><span class="c">w</span><span class="c">h</span><span class="c">a</span><span class="c">t</span></span> </span><span><span class="w" data-k="i2" aria-hidden="true"><span class="c">I</span></span> </span><span><span class="w hl" data-k="notice" aria-hidden="true"><span class="c">n</span><span class="c">o</span><span class="c">t</span><span class="c">i</span><span class="c">c</span><span class="c">e</span><span class="c">,</span></span> </span><span><span class="w hl" data-k="fix" aria-hidden="true"><span class="c">f</span><span class="c">i</span><span class="c">x</span></span> </span><span><span class="w" data-k="what2" aria-hidden="true"><span class="c">w</span><span class="c">h</span><span class="c">a</span><span class="c">t</span></span> </span><span><span class="w ac-out" data-k="slows" aria-hidden="true"><span class="c">s</span><span class="c">l</span><span class="c">o</span><span class="c">w</span><span class="c">s</span></span> </span><span><span class="w ac-lav" data-k="people" aria-hidden="true"><span class="c">p</span><span class="c">e</span><span class="c">o</span><span class="c">p</span><span class="c">l</span><span class="c">e</span></span> </span><span><span class="w ac-lav" data-k="down" aria-hidden="true"><span class="c">d</span><span class="c">o</span><span class="c">w</span><span class="c">n</span><span class="c">,</span></span> </span><span><span class="w ac-sh" data-k="spark" aria-hidden="true"><svg class="gl spin" viewBox="0 0 100 100" focusable="false" aria-hidden="true"><use href="#g-spark" /></svg></span> </span><span><span class="w" data-k="and" aria-hidden="true"><span class="c">a</span><span class="c">n</span><span class="c">d</span></span> </span><span><span class="w ac-amb" data-k="judge" aria-hidden="true"><span class="c">j</span><span class="c">u</span><span class="c">d</span><span class="c">g</span><span class="c">e</span></span> </span><span><span class="w ac-sh" data-k="pinwheel" aria-hidden="true"><svg class="gl spin" viewBox="0 0 100 100" focusable="false" aria-hidden="true"><use href="#g-pinwheel" /></svg></span> </span><span><span class="w" data-k="it" aria-hidden="true"><span class="c">i</span><span class="c">t</span></span> </span><span><span class="w" data-k="by" aria-hidden="true"><span class="c">b</span><span class="c">y</span></span> </span><span><span class="w hl" data-k="impact" aria-hidden="true"><span class="c">i</span><span class="c">m</span><span class="c">p</span><span class="c">a</span><span class="c">c</span><span class="c">t</span><span class="c ac-dot">.</span></span></span>
          </h2>
        </div>
      </div>
    </section>

    <!-- 4. About Editorial Section -->
    <section id="about" class="sec x" aria-labelledby="about-h">
      <div class="container">
        <div class="sec-head reveal reveal--mask">
          ${renderGlyphSwapHeading('Design first, then code', { tag: 'h2', id: 'about-h', className: 'disp', underline: true })}
        </div>
        <div class="story">
          <p class="reveal">
            ${renderEmoGlyph('spark')} I'm Saidur Rahman! ${renderEmoGlyph('clover', { spin: false })} I build across the full stack from ${renderEmoGlyph('pinwheel')} Bangladesh, starting with crisp interactive interfaces in React and TypeScript and going deep into backend architecture. Across 10+ builds I've shipped systems ${renderEmoGlyph('spark')} across real-time messaging, fintech, Kafka microservices, and computer vision ${renderEmoGlyph('globe', { spin: false })}.
          </p>
          <p class="reveal">
            ${renderEmoGlyph('burst')} Architecture and interface craft shape every build equally. From millisecond fraud rule engines and atomic banking ledgers to multi-gateway commerce backends and live PyTorch apps ${renderEmoGlyph('tri')}, I build clean, shared patterns that stay fast and maintainable after launch.
          </p>
          <p class="reveal">
            Right now I'm focused on resilient distributed systems ${renderEmoGlyph('orbit')}, practical AI products with human feedback loops, and unmistakable web experiences that survive contact with real users ${renderEmoGlyph('rays')}.
          </p>
          <p class="reveal">
            Have something worth building well? Let's make it ${renderEmoGlyph('sqcirc', { spin: false })} together! ${renderEmoGlyph('flower')}
          </p>
        </div>
      </div>
    </section>

    <!-- 5. Milestone Section -->
    <section class="sec state x" aria-labelledby="state-h">
      <div class="container">
        <div class="state-vox" aria-hidden="true">${renderVoxelProp('rocket')}</div>
        <h2 class="disp" id="state-h">
          <span class="ln reveal"><span class="num">10</span>+ builds. ${renderEmoGlyph('ddd', { spin: false })}</span>
          <span class="ln reveal">AI to Kafka ${renderEmoGlyph('dots', { spin: false })}</span>
          <span class="ln reveal">systems<span class="sig">.</span> ${renderEmoGlyph('spark')}</span>
        </h2>
        <p class="aside reveal">
          Across real-time messaging ${renderEmoGlyph('circsq', { spin: false })}, fraud detection ${renderEmoGlyph('dots', { spin: false })}, AI &amp; computer vision ${renderEmoGlyph('orbit')}, distributed Kafka brokers, fintech ledgers, multi-gateway commerce, and WebGL 3D ${renderEmoGlyph('globe', { spin: false })}. Built end-to-end from schema to interface ${renderEmoGlyph('arcs', { spin: false })}, with systems discipline on every release.
        </p>
      </div>
    </section>

    <!-- 6. 5-Column Cycling Stack/Domain Slots -->
    <section class="marks x" aria-labelledby="marks-h">
      <div class="container">
        <div class="marks-head reveal">
          <p id="marks-h">Systems, domains &amp; stacks I build across</p>
          <span class="pill pill-ghost marks-count">
            <i aria-hidden="true"></i>${PROJECTS.length} public builds · 2 live AI apps
          </span>
        </div>
        <div class="slots" id="slots" style="--n:5">
          ${PROFILE.slotMarks
            .slice(0, 5)
            .map(
              (label, idx) =>
                `<div class="slot"><span class="wm${idx % 2 ? ' alt' : ''}">${escapeHtml(label)}</span></div>`
            )
            .join('')}
        </div>
      </div>
    </section>

    <!-- 7. Interactive Capabilities Bento -->
    <section class="x" id="capabilities" aria-labelledby="cap-h">
      <div class="container">
        <div class="cap-head">
          <div class="reveal reveal--mask">
            ${renderGlyphSwapHeading('What I build', { tag: 'h2', id: 'cap-h', className: 'disp cap-title', underline: true })}
          </div>
          <a href="/capabilities" data-route class="pill pill--outline pill--sm reveal">All capabilities ${glyph('arrowRight')}</a>
        </div>
        <div class="capx" id="capx">
          <div class="cap-tiles">
            ${CAPABILITIES.map(
              (c, i) => `
              <button
                type="button"
                class="cap-tile"
                id="cap-b${i}"
                aria-controls="cap-p${i}"
                aria-expanded="${i === 0 ? 'true' : 'false'}"
              >
                ${renderEmoGlyph(c.icon)}
                <span class="cap-tile-t">${escapeHtml(c.title)}</span>
              </button>
            `
            ).join('')}
          </div>
          <div class="cap-cards">
            ${CAPABILITIES.map((c, i) => {
              const seenProjects = c.seenIn
                .map((slug) => getProjectBySlug(slug))
                .filter(Boolean);
              return `
                <section
                  class="cap-card"
                  id="cap-p${i}"
                  aria-labelledby="cap-b${i}"${i === 0 ? '' : ' hidden'}
                >
                  <img
                    class="cap-card-char"
                    src="/assets/capability_builder.png"
                    alt="3D illustration of Saidur assembling modular UI blocks and neural nodes"
                  />
                  <div class="cap-card-emo" aria-hidden="true">
                    ${renderEmoGlyph(c.icon)}
                  </div>
                  <h3 class="cap-card-h">${escapeHtml(c.title)}</h3>
                  <p class="cap-card-d">${escapeHtml(c.description)}</p>
                  <div class="cap-card-tags">
                    ${c.tools.map((tool) => `<span class="pill">${escapeHtml(tool)}</span>`).join('')}
                  </div>
                  <div class="cap-card-work">
                    <span class="cap-card-seen">Seen in</span>
                    ${seenProjects
                      .map(
                        (proj) =>
                          `<a href="/work/${escapeHtml(proj.slug)}" data-route class="pill pill-solid pill--sm"><span>${escapeHtml(proj.title)}</span><span class="arr" aria-hidden="true">${glyph('arrowNe')}</span></a>`
                      )
                      .join('')}
                  </div>
                </section>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    </section>

    <!-- 8. Full-Bleed Inverted Acid-Lime Skills Marquee -->
    <section class="x skills-sec" aria-label="Tools I work with">
      <div class="skills reveal" id="skills">
        <div class="lm-row">
          <ul class="lm-track">
            ${skillsTrackMarkup}
          </ul>
          <ul class="lm-track" aria-hidden="true">
            ${skillsTrackMarkup}
          </ul>
        </div>
      </div>
    </section>

    <!-- 9. Works Showcase (Dual-Row Draggable Marquee + Filters + Accordion Index List) -->
    <section id="work" class="sec x" aria-labelledby="work-h">
      <div class="container">
        <div class="works-head">
          <div class="reveal reveal--mask">
            ${renderGlyphSwapHeading('My works', { tag: 'h2', id: 'work-h', className: 'disp', underline: true })}
          </div>
          <span class="eyebrow reveal">${PROJECTS.length} documented builds · click any row for details</span>
        </div>
      </div>

      <section class="mq" id="cards-2" aria-label="Projects, row one" aria-roledescription="carousel">
        <div class="mq-track">
          ${rowOneProjects.map((p) => renderMarqueeCard(p, false)).join('')}
          ${rowOneProjects.map((p) => renderMarqueeCard(p, true)).join('')}
        </div>
      </section>

      <section class="mq mq-rev" id="cards-3" aria-label="Projects, row two" aria-roledescription="carousel">
        <div class="mq-track">
          ${rowTwoProjects.map((p) => renderMarqueeCard(p, false)).join('')}
          ${rowTwoProjects.map((p) => renderMarqueeCard(p, true)).join('')}
        </div>
      </section>

      <div class="container">
        <div class="works-filter-bar">
          <div class="filter-group" id="home-filter-group" role="group" aria-label="Filter projects">
            ${PROJECT_CATEGORIES.map(
              (cat, i) => `
              <button
                type="button"
                class="filter-pill ${i === 0 ? 'is-active' : ''}"
                data-filter="${escapeHtml(cat)}"
                aria-pressed="${i === 0 ? 'true' : 'false'}"
              >
                <span>${escapeHtml(cat)}</span>
                <span class="filter-pill__count">${countProjectsByCategory(cat)}</span>
              </button>
            `
            ).join('')}
          </div>
        </div>

        <div class="list" id="list" tabindex="-1">
          ${renderListRows(PROJECTS)}
        </div>

        <div class="works-bottom">
          <a href="/work" data-route class="pill pill--light">See every project ${glyph('arrowRight')}</a>
          <span class="legend"><span class="status-dot"></span>Live in production</span>
        </div>
      </div>
    </section>

    <!-- 10. Labs (Open-Source Blueprints) -->
    <section id="labs" class="sec labs x" aria-labelledby="labs-h">
      <div class="container">
        <div class="sec-head reveal reveal--mask">
          ${renderGlyphSwapHeading('Labs', { tag: 'h2', id: 'labs-h', className: 'disp', underline: true })}
        </div>
        <p class="lx-lead reveal">
          Open-source blueprints and sandboxes where architecture ideas become working code. Free to fork and explore.
        </p>

        <div class="lx" id="labs-list">
          ${LABS.map((lab) => {
            const slug = escapeHtml(lab.slug);
            return `
              <article class="lx-card">
                <a class="lx-shot" href="/labs/${slug}" data-route aria-label="${escapeHtml(lab.title)}: ${escapeHtml(lab.subtitle)}">
                  ${renderLabPreview(lab, { showTopBar: false })}
                  <span class="lx-badge"><i aria-hidden="true"></i>${escapeHtml(lab.status)}</span>
                </a>
                <div class="lx-body">
                  <span class="lx-n lab-mono">${escapeHtml(lab.eyebrow)}</span>
                  <h3 class="lx-t"><a href="/labs/${slug}" data-route>${escapeHtml(lab.title)}</a></h3>
                  <p class="lx-d">${escapeHtml(lab.description)}</p>
                  <ul class="lx-stack" aria-label="Built with">
                    ${lab.tags
                      .map(
                        (tag) =>
                          `<li class="lx-tech" title="${escapeHtml(tag)}">${renderLabTechIcon(tag)}<span class="sr-only">${escapeHtml(tag)}</span></li>`
                      )
                      .join('')}
                  </ul>
                  <div class="lx-acts">
                    <a href="/labs/${slug}" data-route class="pill pill--signal pill--sm">Read the lab →</a>
                    <a href="${escapeHtml(lab.repoUrl)}" target="_blank" rel="noopener noreferrer" class="pill pill-line pill--sm">GitHub ↗</a>
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>

        <p class="lx-more"><a href="/labs" data-route class="pill pill-lg pill-line">Explore Labs →</a></p>
      </div>
    </section>
  `;

  const mount = (root) => {
    const cleanups = [];
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // 0. Hero rotating word (.rot) with width lock to eliminate horizontal jitter
    const rotEl = root.querySelector('.rot');
    const rotWordEl = root.querySelector('.rot-w');
    if (rotEl && rotWordEl && !reduceMotion) {
      const words = ['builder', 'engineer', 'architect', 'developer'];
      let wordIdx = 0;
      let alive = true;
      let innerTimer = 0;

      const measureWordWidth = (text) => {
        const probe = document.createElement('span');
        probe.className = 'rot-w';
        probe.style.position = 'absolute';
        probe.style.visibility = 'hidden';
        probe.style.pointerEvents = 'none';
        probe.style.left = '-9999px';
        probe.textContent = text;
        rotEl.parentNode.appendChild(probe);
        const w = probe.getBoundingClientRect().width;
        probe.remove();
        return `${w.toFixed(2)}px`;
      };

      const syncRotWidth = () => {
        if (!alive) return;
        rotEl.style.width = measureWordWidth(words[wordIdx]);
      };

      syncRotWidth();
      document.fonts?.ready?.then(syncRotWidth);

      const swapTimer = setInterval(() => {
        wordIdx = (wordIdx + 1) % words.length;
        const nextWord = words[wordIdx];
        rotEl.style.width = measureWordWidth(nextWord);
        rotWordEl.classList.add('is-out');

        clearTimeout(innerTimer);
        innerTimer = setTimeout(() => {
          if (!alive) return;
          rotWordEl.classList.remove('is-out');
          rotWordEl.classList.add('is-in');
          rotWordEl.textContent = nextWord;
          void rotWordEl.offsetWidth;
          rotWordEl.classList.remove('is-in');
        }, 200);
      }, 2600);

      window.addEventListener('resize', syncRotWidth);
      cleanups.push(() => {
        alive = false;
        clearInterval(swapTimer);
        clearTimeout(innerTimer);
        window.removeEventListener('resize', syncRotWidth);
      });
    }

    // 1. Curved wave ticker animation
    const wavePath = root.querySelector('#wave-textpath');
    if (wavePath && !reduceMotion) {
      let offset = 0;
      let rafId = 0;
      const tick = () => {
        offset -= 0.045;
        if (offset < -38) offset = 0;
        wavePath.setAttribute('startOffset', `${offset}%`);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      cleanups.push(() => cancelAnimationFrame(rafId));
    }

    // 2. Scroll-pinned kinetic statement (pure bidirectional timeline + mobile/reduced-motion modes)
    const statement = root.querySelector('#statement');
    const kt = statement?.querySelector('.kt');
    const heroEl = root.querySelector('.hero');
    const waveEl = root.querySelector('.wave');

    if (statement && kt) {
      const wordNodes = Array.from(kt.querySelectorAll('.qx .w[data-k]'));
      const wordMap = new Map();
      const charMap = new Map();
      wordNodes.forEach((el) => {
        const key = el.dataset.k;
        wordMap.set(key, el);
        charMap.set(key, Array.from(el.querySelectorAll('.c')));
      });

      const fxMap = new Map();
      kt.querySelectorAll('.k-fx[data-fx]').forEach((el) => {
        fxMap.set(el.dataset.fx, el);
      });
      const irisEl = kt.querySelector('.k-iris');
      const voxEls = Array.from(kt.querySelectorAll('.kv'));

      const mqMobile = window.matchMedia('(max-width: 860px)');
      const mqCoarse = window.matchMedia('(hover: none) and (pointer: coarse)');
      const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');

      const clamp01 = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v);
      const seg = (val, a, b) => clamp01((val - a) / (b - a));
      const lerp = (a, b, u) => a + (b - a) * u;
      const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
      const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
      const easeInQuad = (x) => x * x;
      const easeOutBack = (x) => {
        const c1 = 1.70158;
        const c3 = c1 + 1;
        return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
      };

      const VOX_SPANS = {
        '-1': { inStart: 0, inEnd: 0, outStart: 2.1, outEnd: 2.55 },
        '1': { inStart: 2.1, inEnd: 2.7, outStart: 4.1, outEnd: 4.55 },
        '2': { inStart: 4.1, inEnd: 4.7, outStart: 6.1, outEnd: 6.55 },
        '3': { inStart: 6.1, inEnd: 6.7, outStart: 7.3, outEnd: 7.75 },
        '4': { inStart: 7.3, inEnd: 7.9, outStart: 10.1, outEnd: 10.55 },
        '6': { inStart: 10.1, inEnd: 10.7, outStart: 13.6, outEnd: 14.05 },
        '8': { inStart: 13.6, inEnd: 14.2, outStart: 14.8, outEnd: 15.25 },
        '9': { inStart: 14.8, inEnd: 15.4, outStart: 16.7, outEnd: 17.15 },
      };

      let boxes = new Map();
      let stageW = window.innerWidth;
      let stageH = window.innerHeight;
      let lastWinW = window.innerWidth;
      let modeCleanup = null;

      const resetInlineStyles = () => {
        document.documentElement.classList.remove('kt-pinned');
        kt.classList.remove('kt-on');
        kt.dataset.theme = 'ink';
        delete kt.dataset.focus;

        if (heroEl) heroEl.style.opacity = '';
        if (waveEl) waveEl.style.opacity = '';

        wordNodes.forEach((el) => {
          el.style.transform = '';
          el.style.opacity = '';
          el.style.transition = '';
          el.style.transitionDelay = '';
          delete el.dataset.cur;
          const chars = charMap.get(el.dataset.k) || [];
          chars.forEach((c) => {
            c.style.transform = '';
          });
        });

        fxMap.forEach((fx) => {
          fx.style.visibility = '';
          fx.style.transform = '';
          fx.style.left = '';
          fx.style.top = '';
          fx.style.removeProperty('--fx-size');
        });

        if (irisEl) {
          irisEl.style.visibility = '';
          irisEl.style.transform = '';
        }

        voxEls.forEach((kv) => {
          kv.style.visibility = '';
          kv.style.transform = '';
        });
      };

      const measure = () => {
        if (!kt.classList.contains('kt-on')) return;
        wordNodes.forEach((el) => {
          el.style.transform = '';
        });

        const ktRect = kt.getBoundingClientRect();
        stageW = ktRect.width || window.innerWidth;
        stageH = ktRect.height || window.innerHeight;

        const nextBoxes = new Map();
        wordNodes.forEach((el) => {
          const r = el.getBoundingClientRect();
          nextBoxes.set(el.dataset.k, {
            x: r.left - ktRect.left + r.width / 2,
            y: r.top - ktRect.top + r.height / 2,
            w: r.width,
            h: r.height,
          });
        });
        boxes = nextBoxes;
      };

      const fitScale = (keys) => {
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;

        keys.forEach((k) => {
          const b = boxes.get(k);
          if (!b) return;
          minX = Math.min(minX, b.x - b.w / 2);
          minY = Math.min(minY, b.y - b.h / 2);
          maxX = Math.max(maxX, b.x + b.w / 2);
          maxY = Math.max(maxY, b.y + b.h / 2);
        });

        if (!Number.isFinite(minX)) {
          return { cx: stageW / 2, cy: stageH / 2, s: 1 };
        }

        const bw = Math.max(1, maxX - minX);
        const bh = Math.max(1, maxY - minY);
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;
        const s = Math.min(2.6, Math.max(1.0, Math.min((stageW * 0.72) / bw, (stageH * 0.42) / bh)));
        return { cx, cy, s };
      };

      const renderAtScroll = () => {
        if (!kt.classList.contains('kt-on')) return;

        const rect = statement.getBoundingClientRect();
        const vh = window.innerHeight || stageH;
        const waveH = waveEl ? waveEl.offsetHeight : 160;
        const entryStart = vh * 0.5 + waveH * 0.5;
        const entryP = clamp01((entryStart - rect.top) / Math.max(1, entryStart));

        const totalTravel = Math.max(1, statement.offsetHeight - vh);
        const rawP = -rect.top / totalTravel;
        const p = clamp01(rawP);
        const isPinned = rawP > 0 && rawP < 1;
        document.documentElement.classList.toggle('kt-pinned', isPinned);

        // Hero + Wave approach fade on desktop
        const fadeP = clamp01((vh * 0.9 - rect.top) / Math.max(1, vh * 0.75));
        const approachOpacity = fadeP > 0 ? (1 - fadeP).toFixed(3) : '';
        if (heroEl) heroEl.style.opacity = approachOpacity;
        if (waveEl) waveEl.style.opacity = approachOpacity;

        const T = 18.9;
        const t = p * T;

        // Fresh pure state for every token on every frame
        const state = new Map();
        wordNodes.forEach((el) => {
          state.set(el.dataset.k, { cY: 130, x: 0, y: 0, s: 1, r: 0, cur: false });
        });

        let theme = 'ink';
        let focus = false;

        if (rawP <= 0) {
          // Pre-pin entry: "I build" zoomed at center, characters rise 130% -> 0%
          focus = true;
          const fit = fitScale(['i', 'build']);
          const cY = lerp(130, 0, easeOutCubic(entryP));
          ['i', 'build'].forEach((k) => {
            const b = boxes.get(k);
            const st = state.get(k);
            if (!st) return;
            st.cY = cY;
            st.cur = true;
            if (b) {
              st.x = (stageW / 2 - fit.cx) + (b.x - fit.cx) * (fit.s - 1);
              st.y = (stageH / 2 - fit.cy) + (b.y - fit.cy) * (fit.s - 1);
              st.s = fit.s;
            }
          });
        } else {
          // Pinned timeline t in [0, 18.9]
          const applyBig = (keys, t0) => {
            if (t < t0) return;
            const cY = lerp(130, 0, easeOutCubic(seg(t, t0, t0 + 0.55)));
            const unzoom = t < t0 + 1.0 ? 0 : easeInOutCubic(seg(t, t0 + 1.0, t0 + 1.9));
            const isActive = t < t0 + 1.9;
            if (isActive) focus = true;
            const fit = isActive ? fitScale(keys) : null;

            keys.forEach((k) => {
              const st = state.get(k);
              if (!st) return;
              st.cY = cY;
              if (isActive && fit) {
                st.cur = true;
                const b = boxes.get(k);
                const fullX = b ? (stageW / 2 - fit.cx) + (b.x - fit.cx) * (fit.s - 1) : 0;
                const fullY = b ? (stageH / 2 - fit.cy) + (b.y - fit.cy) * (fit.s - 1) : 0;
                st.x = lerp(fullX, 0, unzoom);
                st.y = lerp(fullY, 0, unzoom);
                st.s = lerp(fit.s, 1, unzoom);
              }
            });
          };

          const applySlide = (keys, t0, dir) => {
            keys.forEach((k, idx) => {
              const st = state.get(k);
              if (!st) return;
              const w0 = t0 + idx * 0.1;
              if (t < w0) {
                st.x = dir * 0.6 * stageW;
                st.cY = 130;
                return;
              }
              const moveU = easeOutCubic(seg(t, w0, w0 + 1.0));
              st.x = dir * 0.6 * stageW * (1 - moveU);
              st.cY = lerp(130, 0, easeOutCubic(seg(t, w0 + 0.65, w0 + 0.98)));
            });
          };

          const applyIconFlood = (key, t0, nextTheme, color, core) => {
            const st = state.get(key);
            const fx = fxMap.get(key);
            if (!st) return;

            if (t < t0) {
              st.s = 0;
              st.r = 0;
              if (fx) {
                fx.style.visibility = 'hidden';
                fx.style.transform = '';
              }
              return;
            }

            if (t < t0 + 0.7) {
              const popU = easeOutBack(seg(t, t0, t0 + 0.6));
              st.s = Math.max(0, popU);
              st.r = lerp(0, 90, seg(t, t0, t0 + 0.6));
              if (t < t0 + 0.6) st.cur = true;
              if (fx) {
                fx.style.visibility = 'hidden';
                fx.style.transform = '';
              }
              return;
            }

            if (t < t0 + 1.5) {
              const floodU = easeInQuad(seg(t, t0 + 0.7, t0 + 1.5));
              const rot = lerp(90, 180, floodU);
              st.s = 1;
              st.r = rot;

              if (fx) {
                const b = boxes.get(key);
                if (b) {
                  const baseSize = Math.max(16, Math.min(b.w, b.h));
                  const maxDist = Math.hypot(Math.max(b.x, stageW - b.x), Math.max(b.y, stageH - b.y));
                  const rFull = (maxDist * 2) / (baseSize * core) + 2;
                  const fxScale = lerp(1, rFull, floodU);
                  fx.style.setProperty('--fx-size', `${baseSize.toFixed(1)}px`);
                  fx.style.left = `${b.x.toFixed(1)}px`;
                  fx.style.top = `${b.y.toFixed(1)}px`;
                  fx.style.color = color;
                  fx.style.visibility = 'visible';
                  fx.style.transform = `scale(${fxScale.toFixed(3)}) rotate(${rot.toFixed(2)}deg)`;
                }
              }
              return;
            }

            // Flood finished: flip theme & hide flood overlay
            theme = nextTheme;
            st.s = 1;
            st.r = 180;
            if (fx) {
              fx.style.visibility = 'hidden';
              fx.style.transform = '';
            }
          };

          // Initial "I build" unzoom (0.0 -> 1.1)
          {
            const unzoom = t < 0.2 ? 0 : easeInOutCubic(seg(t, 0.2, 1.1));
            const isActive = t < 1.1;
            if (isActive) focus = true;
            const fit = isActive ? fitScale(['i', 'build']) : null;

            ['i', 'build'].forEach((k) => {
              const st = state.get(k);
              if (!st) return;
              st.cY = 0;
              if (isActive && fit) {
                st.cur = true;
                const b = boxes.get(k);
                const fullX = b ? (stageW / 2 - fit.cx) + (b.x - fit.cx) * (fit.s - 1) : 0;
                const fullY = b ? (stageH / 2 - fit.cy) + (b.y - fit.cy) * (fit.s - 1) : 0;
                st.x = lerp(fullX, 0, unzoom);
                st.y = lerp(fullY, 0, unzoom);
                st.s = lerp(fit.s, 1, unzoom);
              }
            });
          }

          // Beats 0..9
          applyIconFlood('burst', 0.6, 'lime', '#c7ff3e', 0.32);
          applyBig(['what', 'i2', 'notice'], 2.1);
          applyBig(['fix'], 4.1);
          applySlide(['what2', 'slows'], 6.1, -1);
          applySlide(['people', 'down'], 7.3, 1);
          applyIconFlood('spark', 8.6, 'ink', '#10110f', 0.16);
          applyBig(['and', 'judge'], 10.1);
          applyIconFlood('pinwheel', 12.1, 'lime', '#c7ff3e', 0.3);
          applySlide(['it', 'by'], 13.6, 1);
          applyBig(['impact'], 14.8);

          // Final centered iris return flood (16.7 -> 17.5) -> ink end hold (17.5 -> 18.9)
          if (irisEl) {
            if (t >= 16.7 && t < 17.5) {
              const iu = easeInQuad(seg(t, 16.7, 17.5));
              const maxIris = Math.hypot(stageW, stageH) / 20 + 2;
              irisEl.style.visibility = 'visible';
              irisEl.style.transform = `scale(${lerp(0, maxIris, iu).toFixed(3)})`;
            } else {
              irisEl.style.visibility = 'hidden';
              irisEl.style.transform = '';
            }
          }
          if (t >= 17.5) {
            theme = 'ink';
          }
        }

        // Hide .k-fx and .k-iris cleanly when before pinned range
        if (rawP <= 0) {
          fxMap.forEach((fx) => {
            fx.style.visibility = 'hidden';
            fx.style.transform = '';
          });
          if (irisEl) {
            irisEl.style.visibility = 'hidden';
            irisEl.style.transform = '';
          }
        }

        // Apply theme & focus attributes
        kt.dataset.theme = theme;
        if (focus) {
          kt.dataset.focus = 'on';
        } else {
          delete kt.dataset.focus;
        }

        // Apply token transforms & character reveals
        wordNodes.forEach((el) => {
          const k = el.dataset.k;
          const st = state.get(k);
          if (!st) return;

          if (st.cur) {
            el.dataset.cur = '1';
          } else {
            delete el.dataset.cur;
          }

          if (el.classList.contains('ac-sh')) {
            el.style.transform = `scale(${st.s.toFixed(3)}) rotate(${st.r.toFixed(2)}deg)`;
          } else {
            el.style.transform =
              st.x === 0 && st.y === 0 && st.s === 1
                ? ''
                : `translate3d(${st.x.toFixed(2)}px, ${st.y.toFixed(2)}px, 0) scale(${st.s.toFixed(3)})`;
            const chars = charMap.get(k) || [];
            const cTrans = st.cY === 0 ? '' : `translateY(${st.cY.toFixed(2)}%)`;
            const dotTrans = st.cY === 0 ? '' : `translateY(${(st.cY * 0.01).toFixed(3)}em)`;
            chars.forEach((c) => {
              c.style.transform = c.classList.contains('ac-dot') ? dotTrans : cTrans;
            });
          }
        });

        // Apply multi-depth voxel parallax props purely from (entryP, t)
        voxEls.forEach((kv) => {
          const bKey = kv.dataset.b;
          const restR = Number(kv.dataset.r || 0);
          const span = VOX_SPANS[bKey];
          if (!span) return;

          let sc = 0;
          let rot = restR;
          let yPct = 0;

          if (bKey === '-1') {
            if (rawP <= 0) {
              const popU = seg(entryP, 0.2, 1.0);
              sc = popU <= 0 ? 0 : Math.max(0, easeOutBack(popU));
              rot = lerp(restR - 50, restR, popU);
              yPct = lerp(0, -8, entryP);
            } else if (t < span.outStart) {
              sc = 1;
              rot = restR;
              yPct = lerp(-8, -30, seg(t, 0, span.outStart));
            } else if (t < span.outEnd) {
              const outU = easeInQuad(seg(t, span.outStart, span.outEnd));
              sc = lerp(1, 0, outU);
              rot = lerp(restR, restR + 70, outU);
              yPct = -30;
            }
          } else {
            if (rawP > 0 && t >= span.inStart && t < span.outEnd) {
              yPct = lerp(0, -30, seg(t, span.inStart, span.outStart));
              if (t < span.inEnd) {
                const inU = seg(t, span.inStart, span.inEnd);
                sc = Math.max(0, easeOutBack(inU));
                rot = lerp(restR - 50, restR, inU);
              } else if (t < span.outStart) {
                sc = 1;
                rot = restR;
              } else {
                const outU = easeInQuad(seg(t, span.outStart, span.outEnd));
                sc = lerp(1, 0, outU);
                rot = lerp(restR, restR + 70, outU);
              }
            }
          }

          if (sc <= 0.001) {
            kv.style.visibility = 'hidden';
            kv.style.transform = 'scale(0)';
          } else {
            kv.style.visibility = 'visible';
            kv.style.transform = `translate3d(0, ${yPct.toFixed(2)}%, 0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
          }
        });
      };

      const setupStatementMode = () => {
        if (typeof modeCleanup === 'function') {
          modeCleanup();
          modeCleanup = null;
        }
        resetInlineStyles();

        const isReduced = mqReduce.matches;
        const isMobile = mqMobile.matches || mqCoarse.matches;

        if (isReduced) {
          return;
        }

        if (isMobile) {
          if (!('IntersectionObserver' in window)) return;
          wordNodes.forEach((w, idx) => {
            w.style.opacity = '0';
            w.style.transform = 'translateY(14px)';
            w.style.transition = 'opacity 0.45s var(--ease), transform 0.45s var(--ease)';
            w.style.transitionDelay = `${Math.min(idx * 28, 420)}ms`;
          });

          const io = new IntersectionObserver(
            (entries) => {
              entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                wordNodes.forEach((w) => {
                  w.style.opacity = '1';
                  w.style.transform = 'translateY(0)';
                });
                io.disconnect();
              });
            },
            { threshold: 0.15 }
          );
          io.observe(statement);
          modeCleanup = () => io.disconnect();
          return;
        }

        // Desktop kinetic mode
        kt.classList.add('kt-on');
        let alive = true;
        let resizeTimer = 0;

        const remeasureAndRender = () => {
          if (!alive) return;
          measure();
          renderAtScroll();
        };

        remeasureAndRender();
        document.fonts?.ready?.then(remeasureAndRender);

        const onScroll = () => renderAtScroll();
        const onResize = () => {
          const nextW = window.innerWidth;
          if (Math.abs(nextW - lastWinW) > 40) {
            lastWinW = nextW;
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(remeasureAndRender, 250);
          } else {
            renderAtScroll();
          }
        };

        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onResize, { passive: true });

        modeCleanup = () => {
          alive = false;
          clearTimeout(resizeTimer);
          window.removeEventListener('scroll', onScroll);
          window.removeEventListener('resize', onResize);
        };
      };

      const onMediaChange = () => setupStatementMode();
      [mqMobile, mqCoarse, mqReduce].forEach((mq) => {
        if (typeof mq.addEventListener === 'function') {
          mq.addEventListener('change', onMediaChange);
        } else if (typeof mq.addListener === 'function') {
          mq.addListener(onMediaChange);
        }
      });

      setupStatementMode();

      cleanups.push(() => {
        if (typeof modeCleanup === 'function') {
          modeCleanup();
          modeCleanup = null;
        }
        [mqMobile, mqCoarse, mqReduce].forEach((mq) => {
          if (typeof mq.removeEventListener === 'function') {
            mq.removeEventListener('change', onMediaChange);
          } else if (typeof mq.removeListener === 'function') {
            mq.removeListener(onMediaChange);
          }
        });
        resetInlineStyles();
      });
    }

    // 2b. Live Glyph-Swap Heading Controller ([data-gs])
    const gsHeadings = Array.from(root.querySelectorAll('[data-gs]'));
    if (gsHeadings.length && !reduceMotion) {
      const activeHeadings = new Set();
      const gsTimers = new Set();

      const swapOneLetter = (heading) => {
        if (!heading.isConnected) {
          activeHeadings.delete(heading);
          return;
        }
        if (heading.querySelector('.g.sw')) return;

        const fontSize = Number.parseFloat(getComputedStyle(heading).fontSize) || 16;
        const candidates = Array.from(heading.querySelectorAll('.g')).filter(
          (el) => /[a-z0-9]/i.test(el.textContent || '') && el.getBoundingClientRect().width >= 0.5 * fontSize
        );
        if (!candidates.length) return;

        const target = candidates[Math.floor(Math.random() * candidates.length)];
        const glyphName = SWAP_GLYPHS[Math.floor(Math.random() * SWAP_GLYPHS.length)];
        target.classList.add('sw');
        target.insertAdjacentHTML(
          'beforeend',
          renderHeroGlyph(glyphName, { spin: SPIN_GLYPHS.has(glyphName), extraClass: 'gs-g' })
        );

        const tid = setTimeout(() => {
          gsTimers.delete(tid);
          target.classList.remove('sw');
          target.querySelector('.gs-g')?.remove();
        }, 560);
        gsTimers.add(tid);
      };

      let gsObserver = null;
      if ('IntersectionObserver' in window) {
        gsObserver = new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              activeHeadings.add(entry.target);
            } else {
              activeHeadings.delete(entry.target);
            }
          });
        });
        gsHeadings.forEach((h) => gsObserver.observe(h));
      } else {
        gsHeadings.forEach((h) => activeHeadings.add(h));
      }

      const gsInterval = setInterval(() => {
        if (document.hidden) return;
        activeHeadings.forEach(swapOneLetter);
      }, 700);

      cleanups.push(() => {
        clearInterval(gsInterval);
        gsTimers.forEach((tid) => clearTimeout(tid));
        gsTimers.clear();
        gsObserver?.disconnect();
        activeHeadings.clear();
        gsHeadings.forEach((h) => {
          h.querySelectorAll('.g.sw').forEach((el) => {
            el.classList.remove('sw');
            el.querySelector('.gs-g')?.remove();
          });
        });
      });
    }

    // 2c. 5-Column / 3-Column Cycling Slot Machine (#slots)
    const slotsEl = root.querySelector('#slots');
    if (slotsEl && Array.isArray(PROFILE.slotMarks) && PROFILE.slotMarks.length) {
      const items = PROFILE.slotMarks;
      const getCols = () => (window.innerWidth < 640 ? 3 : 5);
      let currentCols = 0;
      let slotInterval = 0;
      const slotTimers = new Set();
      const slotRafs = new Set();

      const clearSlotTimers = () => {
        clearInterval(slotInterval);
        slotInterval = 0;
        slotTimers.forEach((tid) => clearTimeout(tid));
        slotTimers.clear();
        slotRafs.forEach((rid) => cancelAnimationFrame(rid));
        slotRafs.clear();
      };

      const buildSlots = (cols) => {
        clearSlotTimers();
        currentCols = cols;
        slotsEl.style.setProperty('--n', String(cols));
        slotsEl.innerHTML = items
          .slice(0, cols)
          .map(
            (label, idx) =>
              `<div class="slot"><span class="wm${idx % 2 ? ' alt' : ''}">${escapeHtml(label)}</span></div>`
          )
          .join('');

        if (reduceMotion || items.length <= cols) return;

        let cursor = cols % items.length;
        slotInterval = setInterval(() => {
          if (document.hidden) return;
          Array.from(slotsEl.children).forEach((slotNode, idx) => {
            const t1 = setTimeout(() => {
              slotTimers.delete(t1);
              const wm = slotNode.firstElementChild;
              if (!wm || !wm.isConnected) return;

              const nextIdx = cursor;
              const nextLabel = items[nextIdx];
              const isAlt = nextIdx % 2 === 1;
              cursor = (cursor + 1) % items.length;

              wm.classList.add('out');
              const t2 = setTimeout(() => {
                slotTimers.delete(t2);
                if (!wm.isConnected) return;
                wm.className = isAlt ? 'wm alt in' : 'wm in';
                wm.textContent = nextLabel;

                const r1 = requestAnimationFrame(() => {
                  slotRafs.delete(r1);
                  const r2 = requestAnimationFrame(() => {
                    slotRafs.delete(r2);
                    wm.classList.remove('in');
                  });
                  slotRafs.add(r2);
                });
                slotRafs.add(r1);
              }, 450);
              slotTimers.add(t2);
            }, 140 * idx);
            slotTimers.add(t1);
          });
        }, 3200);
      };

      buildSlots(getCols());

      const onSlotResize = () => {
        const nextCols = getCols();
        if (nextCols !== currentCols) {
          buildSlots(nextCols);
        }
      };

      window.addEventListener('resize', onSlotResize, { passive: true });
      cleanups.push(() => {
        clearSlotTimers();
        window.removeEventListener('resize', onSlotResize);
      });
    }

    // 3. Interactive Capabilities Bento switcher
    const capTiles = Array.from(root.querySelectorAll('#capx .cap-tile'));
    const capCards = Array.from(root.querySelectorAll('#capx .cap-card'));
    if (capTiles.length && capCards.length) {
      const hoverDesktopMQ = window.matchMedia('(hover: hover) and (min-width: 861px)');
      let activeIndex = 0;

      const setActiveCap = (idx) => {
        if (idx < 0 || idx >= capCards.length) return;
        activeIndex = idx;
        capTiles.forEach((tile, i) => {
          tile.setAttribute('aria-expanded', String(i === idx));
        });
        capCards.forEach((card, i) => {
          card.hidden = i !== idx;
        });
      };

      setActiveCap(activeIndex);

      capTiles.forEach((tile, i) => {
        const onClick = () => {
          setActiveCap(i);
          if (!hoverDesktopMQ.matches) {
            const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            capCards[i]?.scrollIntoView({
              block: 'nearest',
              behavior: prefersReducedMotion ? 'auto' : 'smooth',
            });
          }
        };

        const onPointerEnter = () => {
          if (hoverDesktopMQ.matches) {
            setActiveCap(i);
          }
        };

        const onFocus = () => {
          setActiveCap(i);
        };

        tile.addEventListener('click', onClick);
        tile.addEventListener('pointerenter', onPointerEnter);
        tile.addEventListener('focus', onFocus);

        cleanups.push(() => {
          tile.removeEventListener('click', onClick);
          tile.removeEventListener('pointerenter', onPointerEnter);
          tile.removeEventListener('focus', onFocus);
        });
      });
    }

    // 4. Dual Draggable Works Marquees, #list Accordion, Filter Bar, Year Scramble & #peek Portal
    initDraggableMarquee(root.querySelector('#cards-2'), { reverse: false, speed: 0.72 }, cleanups);
    initDraggableMarquee(root.querySelector('#cards-3'), { reverse: true, speed: 0.62 }, cleanups);

    const filterGroup = root.querySelector('#home-filter-group');
    const listEl = root.querySelector('#list');

    // Mount #peek portal onto document.body (outside #work stacking context)
    document.getElementById('peek')?.remove();
    const peekEl = document.createElement('div');
    peekEl.className = 'peek';
    peekEl.id = 'peek';
    peekEl.setAttribute('aria-hidden', 'true');
    peekEl.innerHTML = '<div class="peek-media" id="peek-media"></div><span class="peek-tag" id="peek-tag"></span>';
    document.body.appendChild(peekEl);

    const peekMedia = peekEl.querySelector('#peek-media');
    const peekTag = peekEl.querySelector('#peek-tag');
    const mqCoarseOrNoHover = window.matchMedia('(hover: none), (pointer: coarse)');

    let peekVisible = false;
    let peekRaf = 0;
    let activePeekSlug = '';
    let targetPeekX = 0;
    let targetPeekY = 0;
    let curPeekX = 0;
    let curPeekY = 0;

    const clampPeekPos = (px, py) => ({
      x: Math.max(12, Math.min(window.innerWidth - 312, px + 28)),
      y: Math.max(12, Math.min(window.innerHeight - 237, py - 110)),
    });

    const tickPeek = () => {
      if (!peekVisible || !peekEl.isConnected) {
        peekRaf = 0;
        return;
      }
      curPeekX += (targetPeekX - curPeekX) * 0.18;
      curPeekY += (targetPeekY - curPeekY) * 0.18;
      peekEl.style.transform = `translate3d(${curPeekX.toFixed(2)}px, ${curPeekY.toFixed(2)}px, 0)`;
      peekRaf = requestAnimationFrame(tickPeek);
    };

    const hidePeek = () => {
      if (!peekVisible && !activePeekSlug) return;
      peekVisible = false;
      activePeekSlug = '';
      peekEl.classList.remove('on');
      cancelAnimationFrame(peekRaf);
      peekRaf = 0;
    };

    const showPeekForButton = (btn, clientX, clientY) => {
      if (mqCoarseOrNoHover.matches) {
        hidePeek();
        return;
      }
      const slug = btn.dataset.slug || '';
      const proj = slug ? getProjectBySlug(slug) : null;
      if (!proj || !peekMedia || !peekTag) {
        hidePeek();
        return;
      }

      if (slug !== activePeekSlug) {
        activePeekSlug = slug;
        peekMedia.innerHTML = renderCover(proj.cover, proj.title);
        peekTag.textContent = proj.live ? '● Live' : proj.year;
      }

      const pos = clampPeekPos(clientX, clientY);
      targetPeekX = pos.x;
      targetPeekY = pos.y;

      if (!peekVisible) {
        curPeekX = pos.x;
        curPeekY = pos.y;
        peekEl.style.transform = `translate3d(${curPeekX.toFixed(2)}px, ${curPeekY.toFixed(2)}px, 0)`;
        peekVisible = true;
        peekEl.classList.add('on');
        if (!peekRaf) {
          peekRaf = requestAnimationFrame(tickPeek);
        }
      }
    };

    // Row year scramble controller with full cleanup
    let rowScrambleObserver = null;
    let rowScrambleCleanups = [];

    const clearRowScramble = () => {
      rowScrambleObserver?.disconnect();
      rowScrambleObserver = null;
      rowScrambleCleanups.forEach((fn) => fn());
      rowScrambleCleanups = [];
      listEl?.querySelectorAll('.y').forEach((yEl) => {
        if (yEl._scrambleTimer) {
          clearInterval(yEl._scrambleTimer);
          yEl._scrambleTimer = 0;
        }
      });
    };

    const bindRowScramble = () => {
      clearRowScramble();
      if (!listEl || reduceMotion) return;

      const buttons = Array.from(listEl.querySelectorAll('.item > button.row-toggle'));
      if (!buttons.length) return;

      buttons.forEach((btn) => {
        const onMouseEnter = () => {
          const yearEl = btn.querySelector('.y');
          if (yearEl) scrambleYear(yearEl, btn.dataset.year || '2026');
        };
        btn.addEventListener('mouseenter', onMouseEnter);
        rowScrambleCleanups.push(() => btn.removeEventListener('mouseenter', onMouseEnter));
      });

      if ('IntersectionObserver' in window) {
        rowScrambleObserver = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (!entry.isIntersecting) return;
              const btn = entry.target;
              const yearEl = btn.querySelector('.y');
              if (yearEl) scrambleYear(yearEl, btn.dataset.year || '2026');
              rowScrambleObserver?.unobserve(btn);
            });
          },
          { threshold: 0.35 }
        );
        buttons.forEach((btn) => rowScrambleObserver.observe(btn));
      }
    };

    bindRowScramble();

    const onListClick = (e) => {
      const btn = e.target.closest('#list .item > button.row-toggle');
      if (!btn || !listEl?.contains(btn)) return;

      hidePeek();
      const wasExpanded = btn.getAttribute('aria-expanded') === 'true';

      listEl.querySelectorAll('.item > button.row-toggle').forEach((b) => {
        b.setAttribute('aria-expanded', 'false');
      });
      listEl.querySelectorAll('.item > .detail').forEach((d) => {
        d.hidden = true;
      });

      if (!wasExpanded) {
        btn.setAttribute('aria-expanded', 'true');
        const detailId = btn.getAttribute('aria-controls');
        const detail = detailId
          ? listEl.querySelector(`#${CSS.escape(detailId)}`)
          : btn.nextElementSibling;
        if (detail) detail.hidden = false;
      }
    };

    const onListPointerMove = (e) => {
      if (e.pointerType !== 'mouse' || mqCoarseOrNoHover.matches) {
        hidePeek();
        return;
      }
      if (e.target.closest('.detail')) {
        hidePeek();
        return;
      }
      const btn = e.target.closest('#list .item > button.row-toggle');
      if (!btn || !listEl?.contains(btn)) {
        hidePeek();
        return;
      }
      showPeekForButton(btn, e.clientX, e.clientY);
    };

    const onListPointerLeave = () => {
      hidePeek();
    };

    const onFilterClick = (e) => {
      const btn = e.target.closest('.filter-pill');
      if (!btn || !listEl || !filterGroup) return;
      const category = btn.dataset.filter || 'All';

      hidePeek();
      clearRowScramble();

      filterGroup.querySelectorAll('.filter-pill').forEach((b) => {
        const isActive = b === btn;
        b.classList.toggle('is-active', isActive);
        b.setAttribute('aria-pressed', String(isActive));
      });

      const filtered =
        category === 'All'
          ? PROJECTS
          : PROJECTS.filter((p) => p.categories.includes(category));

      listEl.innerHTML = renderListRows(filtered);
      bindRowScramble();
    };

    const onWindowScrollPeek = () => hidePeek();
    const onWindowBlurPeek = () => hidePeek();
    const onVisibilityPeek = () => {
      if (document.hidden) hidePeek();
    };

    listEl?.addEventListener('click', onListClick);
    listEl?.addEventListener('pointermove', onListPointerMove);
    listEl?.addEventListener('pointerleave', onListPointerLeave);
    listEl?.addEventListener('pointercancel', onListPointerLeave);
    filterGroup?.addEventListener('click', onFilterClick);
    window.addEventListener('scroll', onWindowScrollPeek, { passive: true });
    window.addEventListener('blur', onWindowBlurPeek);
    document.addEventListener('visibilitychange', onVisibilityPeek);

    cleanups.push(() => {
      hidePeek();
      clearRowScramble();
      listEl?.removeEventListener('click', onListClick);
      listEl?.removeEventListener('pointermove', onListPointerMove);
      listEl?.removeEventListener('pointerleave', onListPointerLeave);
      listEl?.removeEventListener('pointercancel', onListPointerLeave);
      filterGroup?.removeEventListener('click', onFilterClick);
      window.removeEventListener('scroll', onWindowScrollPeek);
      window.removeEventListener('blur', onWindowBlurPeek);
      document.removeEventListener('visibilitychange', onVisibilityPeek);
      peekEl.remove();
    });

    return () => {
      cleanups.forEach((fn) => fn());
    };
  };

  return {
    title: 'saidur.dev — Saidur Rahman | Full-Stack & AI Systems Engineer',
    html,
    mount,
  };
};
