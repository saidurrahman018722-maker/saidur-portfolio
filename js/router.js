import { renderHome } from './views/home.js';
import { renderWork } from './views/work.js';
import { renderCaseStudy } from './views/caseStudy.js';
import { renderCapabilities } from './views/capabilities.js';
import { renderAbout } from './views/about.js';
import { renderLabs, renderLabDetail } from './views/labs.js';
import { renderInquire } from './views/inquire.js';
import { closeLightbox } from './components/lightbox.js';
import { scrollToTarget, pauseSmoothScroll, resumeSmoothScroll } from './lib/smoothScroll.js';

let currentCleanup = null;
let revealObserver = null;
let isTransitioning = false;

const resolveRoute = (pathname) => {
  const clean = pathname.replace(/\/+$/, '') || '/';

  if (clean === '/') return renderHome();
  if (clean === '/work') return renderWork();
  if (clean.startsWith('/work/')) return renderCaseStudy(clean.slice('/work/'.length));
  if (clean === '/capabilities') return renderCapabilities();
  if (clean === '/about') return renderAbout();
  if (clean === '/labs') return renderLabs();
  if (clean.startsWith('/labs/')) return renderLabDetail(clean.slice('/labs/'.length));
  if (clean === '/inquire') return renderInquire();

  return renderHome();
};

const setupReveals = (root) => {
  revealObserver?.disconnect();
  const targets = Array.from(root.querySelectorAll('.reveal'));
  if (!targets.length) return;

  if (!('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-revealed'));
    return;
  }

  revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
  );

  targets.forEach((el) => revealObserver.observe(el));
};

export const mountRoute = (pathname, hash = '') => {
  const app = document.getElementById('app');
  if (!app) return;

  document.documentElement.classList.remove('menu-open', 'face-open', 'kt-pinned', 'slb-open');
  const lightbox = document.getElementById('lightbox-modal');
  if (lightbox && lightbox.open) {
    closeLightbox({ restoreFocus: false });
  } else if (lightbox && typeof lightbox.close === 'function' && lightbox.hasAttribute('open')) {
    lightbox.close();
  }

  if (typeof currentCleanup === 'function') {
    currentCleanup();
    currentCleanup = null;
  }

  if (!hash || hash === '#top') {
    scrollToTarget(0, { immediate: true });
  }

  const view = resolveRoute(pathname);
  document.title = view.title;
  app.innerHTML = view.html;

  if (typeof view.mount === 'function') {
    const cleanup = view.mount(app);
    if (typeof cleanup === 'function') currentCleanup = cleanup;
  }

  setupReveals(app);

  if (hash && hash !== '#top') {
    requestAnimationFrame(() => {
      const target = document.querySelector(hash);
      if (target) {
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        scrollToTarget(target, { immediate: reduceMotion });
      }
    });
  } else {
    scrollToTarget(0, { immediate: true });
  }
};

export const navigateTo = (href, push = true) => {
  const url = new URL(href, window.location.origin);
  const nextPath = url.pathname.replace(/\/+$/, '') || '/';
  const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';

  // Same-page hash navigation
  if (nextPath === currentPath && url.hash) {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (url.hash === '#top') {
      scrollToTarget(0, { immediate: reduceMotion });
      return;
    }
    const target = document.querySelector(url.hash);
    if (target) scrollToTarget(target, { immediate: reduceMotion });
    return;
  }

  if (isTransitioning) return;

  const curtain = document.getElementById('curtain');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!curtain || reduceMotion) {
    if (push) history.pushState({}, '', url.pathname + url.hash);
    mountRoute(url.pathname, url.hash);
    return;
  }

  isTransitioning = true;
  pauseSmoothScroll();
  curtain.classList.remove('is-exit');
  curtain.classList.add('is-active');

  setTimeout(() => {
    if (push) history.pushState({}, '', url.pathname + url.hash);
    mountRoute(url.pathname, url.hash);

    requestAnimationFrame(() => {
      curtain.classList.remove('is-active');
      curtain.classList.add('is-exit');
      setTimeout(() => {
        curtain.classList.remove('is-exit');
        isTransitioning = false;
        resumeSmoothScroll();
      }, 360);
    });
  }, 240);
};
