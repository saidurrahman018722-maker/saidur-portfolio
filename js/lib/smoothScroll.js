/**
 * Lightweight zero-dependency smooth-wheel physics controller (Lenis-equivalent damping).
 * Preserves native touch momentum, keyboard scrolling, scrollbar drags, zoom,
 * nested scrollable containers, and overlay/curtain scroll locks.
 */

const LERP = 0.1;
const SNAP_THRESHOLD = 0.35;
const DIVERGENCE_THRESHOLD = 2;

let initialized = false;
let isEnabled = false;
let isPaused = false;
let isReducedMotion = false;
let rafId = null;

let currentY = 0;
let targetY = 0;
let lastProgrammaticY = 0;

let motionQuery = null;
let originalScrollTo = null;
let nativeScrollTo = null;

const callNativeScrollTo = (...args) => {
  if (nativeScrollTo) {
    nativeScrollTo(...args);
  } else if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo(...args);
  }
};

const getMaxScroll = () =>
  Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const isOverlayBlocked = () => {
  if (isPaused) return true;
  const html = document.documentElement;
  if (html.classList.contains('menu-open') || html.classList.contains('face-open')) {
    return true;
  }
  const lightbox = document.getElementById('lightbox-modal');
  if (lightbox && (lightbox.open || document.documentElement.classList.contains('slb-open'))) {
    return true;
  }
  const curtain = document.getElementById('curtain');
  if (curtain && curtain.classList.contains('is-active')) {
    return true;
  }
  return false;
};

const stopRaf = () => {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
};

const syncFromWindow = () => {
  const y = window.scrollY;
  currentY = y;
  targetY = y;
  lastProgrammaticY = y;
};

const tick = () => {
  rafId = null;

  if (!isEnabled || isReducedMotion || isOverlayBlocked()) {
    syncFromWindow();
    return;
  }

  const maxScroll = getMaxScroll();
  targetY = clamp(targetY, 0, maxScroll);
  currentY = clamp(currentY, 0, maxScroll);

  const delta = targetY - currentY;
  if (Math.abs(delta) < SNAP_THRESHOLD) {
    currentY = targetY;
    lastProgrammaticY = currentY;
    callNativeScrollTo(0, currentY);
    return;
  }

  currentY += delta * LERP;
  lastProgrammaticY = currentY;
  callNativeScrollTo(0, currentY);

  rafId = requestAnimationFrame(tick);
};

const startRaf = () => {
  if (rafId === null) {
    rafId = requestAnimationFrame(tick);
  }
};

const shouldYieldToTarget = (target, deltaY) => {
  const dir = Math.sign(deltaY);
  if (dir === 0) return true;

  let node = target instanceof Element ? target : target?.parentElement || null;
  while (node && node !== document.body && node !== document.documentElement) {
    if (node.hasAttribute('data-lenis-prevent')) {
      return true;
    }
    const style = getComputedStyle(node);
    const overflowY = style.overflowY;
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight + 1) {
      const canScrollDown = dir > 0 && node.scrollTop + node.clientHeight < node.scrollHeight - 1;
      const canScrollUp = dir < 0 && node.scrollTop > 1;
      if (canScrollDown || canScrollUp) {
        return true;
      }
    }
    node = node.parentElement;
  }
  return false;
};

const onWheel = (e) => {
  if (!isEnabled || isReducedMotion) return;

  // 2. Skip browser zoom / pinch-to-zoom gestures
  if (e.ctrlKey || e.metaKey) return;

  // 5. Yield & cancel inertia when overlays or route curtain are active
  if (isOverlayBlocked()) {
    stopRaf();
    syncFromWindow();
    return;
  }

  // 3. Normalize deltaY across pixel / line / page delta modes
  let deltaY = e.deltaY;
  if (e.deltaMode === 1) {
    deltaY *= 16;
  } else if (e.deltaMode === 2) {
    deltaY *= window.innerHeight;
  }
  if (!deltaY) return;

  // 4. Yield to [data-lenis-prevent] or scrollable nested containers
  if (shouldYieldToTarget(e.target, deltaY)) {
    return;
  }

  e.preventDefault();

  if (rafId === null) {
    currentY = window.scrollY;
    targetY = window.scrollY;
    lastProgrammaticY = window.scrollY;
  }

  // 6. Dynamically clamp targetY against current document scroll bounds
  const maxScroll = getMaxScroll();
  targetY = clamp(targetY + deltaY, 0, maxScroll);
  startRaf();
};

const onScroll = () => {
  if (!isEnabled || isReducedMotion) return;
  const actualY = window.scrollY;
  // 7. External scroll divergence sync (#back-to-top-btn, keyboard, scrollbar drag)
  if (Math.abs(actualY - lastProgrammaticY) > DIVERGENCE_THRESHOLD) {
    stopRaf();
    currentY = actualY;
    targetY = actualY;
    lastProgrammaticY = actualY;
  }
};

const onResize = () => {
  if (!isEnabled || isReducedMotion) return;
  const maxScroll = getMaxScroll();
  targetY = clamp(targetY, 0, maxScroll);
  currentY = clamp(currentY, 0, maxScroll);
};

const wrappedScrollTo = (...args) => {
  const opts =
    typeof args[0] === 'object' && args[0] !== null
      ? args[0]
      : { left: args[0], top: args[1] };

  if (typeof opts?.top === 'number' && Number.isFinite(opts.top)) {
    if (opts.behavior === 'smooth' && !isOverlayBlocked()) {
      scrollToTarget(opts.top);
      return;
    }
    stopRaf();
    callNativeScrollTo(...args);
    syncFromWindow();
    return;
  }

  callNativeScrollTo(...args);
};

const enable = () => {
  if (isEnabled || isReducedMotion) return;
  isEnabled = true;
  if (!originalScrollTo && typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    originalScrollTo = window.scrollTo;
    nativeScrollTo = originalScrollTo.bind(window);
    window.scrollTo = wrappedScrollTo;
  }
  syncFromWindow();
  document.documentElement.classList.add('smooth-scroll');
  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
};

const disable = () => {
  stopRaf();
  isEnabled = false;
  if (originalScrollTo && typeof window !== 'undefined') {
    window.scrollTo = originalScrollTo;
    originalScrollTo = null;
    nativeScrollTo = null;
  }
  document.documentElement.classList.remove('smooth-scroll');
  window.removeEventListener('wheel', onWheel);
  window.removeEventListener('scroll', onScroll);
  window.removeEventListener('resize', onResize);
};

const onMotionChange = (e) => {
  isReducedMotion = e.matches;
  if (isReducedMotion) {
    disable();
  } else if (initialized) {
    enable();
  }
};

export const initSmoothScroll = () => {
  if (initialized) return;
  initialized = true;

  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  isReducedMotion = motionQuery.matches;

  if (typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', onMotionChange);
  } else if (typeof motionQuery.addListener === 'function') {
    motionQuery.addListener(onMotionChange);
  }

  if (!isReducedMotion) {
    enable();
  } else {
    document.documentElement.classList.remove('smooth-scroll');
  }
};

export const scrollToTarget = (target, { immediate = false } = {}) => {
  const maxScroll = getMaxScroll();
  let resolvedY = 0;

  if (typeof target === 'number' && Number.isFinite(target)) {
    resolvedY = target;
  } else if (target === '#top' || target === 'top') {
    resolvedY = 0;
  } else {
    const el =
      target instanceof Element
        ? target
        : typeof target === 'string'
          ? document.querySelector(target)
          : null;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const scrollMarginTop = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    resolvedY = window.scrollY + rect.top - scrollMarginTop;
  }

  resolvedY = clamp(resolvedY, 0, maxScroll);

  if (immediate || !isEnabled || isReducedMotion || isOverlayBlocked()) {
    stopRaf();
    currentY = resolvedY;
    targetY = resolvedY;
    lastProgrammaticY = resolvedY;
    callNativeScrollTo({ top: resolvedY, behavior: 'instant' });
    return;
  }

  if (rafId === null) {
    currentY = window.scrollY;
    lastProgrammaticY = window.scrollY;
  }
  targetY = resolvedY;
  startRaf();
};

export const pauseSmoothScroll = () => {
  isPaused = true;
  stopRaf();
  syncFromWindow();
};

export const resumeSmoothScroll = () => {
  isPaused = false;
  syncFromWindow();
};

export const destroySmoothScroll = () => {
  if (!initialized) return;
  initialized = false;
  isPaused = false;
  disable();

  if (motionQuery) {
    if (typeof motionQuery.removeEventListener === 'function') {
      motionQuery.removeEventListener('change', onMotionChange);
    } else if (typeof motionQuery.removeListener === 'function') {
      motionQuery.removeListener(onMotionChange);
    }
    motionQuery = null;
  }
};
