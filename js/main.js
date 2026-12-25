import { mountHeader } from './components/header.js';
import { mountFooter } from './components/footer.js';
import { mountRoute, navigateTo } from './router.js';

const init = () => {
  const { closeMenu, closeAvatar } = mountHeader();
  mountFooter();

  // Initial route render
  mountRoute(window.location.pathname, window.location.hash);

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

    if (rawHref.startsWith('#')) {
      const target = document.querySelector(rawHref);
      if (target) {
        e.preventDefault();
        closeMenu();
        closeAvatar();
        target.scrollIntoView({ behavior: 'smooth' });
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
