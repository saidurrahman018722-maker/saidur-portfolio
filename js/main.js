import { mountHeader } from './components/header.js';
import { mountFooter } from './components/footer.js';
import { mountRoute, navigateTo } from './router.js';
import { initSmoothScroll, scrollToTarget } from './lib/smoothScroll.js';

const dismissInitialLoader = () => {
  const loader = document.getElementById('site-loader');
  if (!loader) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) {
    loader.classList.add('leave');
    loader.style.display = 'none';
    return;
  }

  let dismissed = false;
  const finish = () => {
    if (dismissed) return;
    dismissed = true;
    loader.classList.add('leave');
  };

  const minWait = new Promise((resolve) => setTimeout(resolve, 360));
  const fontsWait = document.fonts?.ready
    ? Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 420))])
    : Promise.resolve();

  Promise.all([minWait, fontsWait]).then(() => {
    requestAnimationFrame(finish);
  });
};

const init = () => {
  initSmoothScroll();
  const { closeMenu, closeAvatar } = mountHeader();
  mountFooter();

  // Initial route render
  mountRoute(window.location.pathname, window.location.hash);
  dismissInitialLoader();

  // Intercept internal SPA links globally
  document.addEventListener('click', (e) => {
    const anchor = e.target.closest('a[href]');
    if (!anchor) return;
    if (anchor.hasAttribute('download')) return;
    if (anchor.target && anchor.target !== '_self') return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;

    const rawHref = anchor.getAttribute('href') || '';
    if (rawHref.startsWith('mailto:') || rawHref.startsWith('tel:') || rawHref.startsWith('http')) {
      return;
    }

    if (rawHref === '#top') {
      e.preventDefault();
      closeMenu();
      closeAvatar();
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      scrollToTarget(0, { immediate: reduceMotion });
      return;
    }

    if (rawHref.startsWith('#')) {
      const target = document.querySelector(rawHref);
      if (target) {
        e.preventDefault();
        closeMenu();
        closeAvatar();
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        scrollToTarget(target, { immediate: reduceMotion });
      }
      return;
    }

    if (anchor.hasAttribute('data-route') || rawHref.startsWith('/')) {
      e.preventDefault();
      closeMenu();
      closeAvatar();
      navigateTo(rawHref, true);
    }
  });

  window.addEventListener('popstate', () => {
    closeMenu();
    closeAvatar();
    mountRoute(window.location.pathname, window.location.hash);
  });
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
