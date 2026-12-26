import { PROFILE } from '../data/profile.js';
import { PROJECTS } from '../data/projects.js';
import { glyph, escapeHtml } from './glyphs.js';

const NAV_ITEMS = [
  {
    href: '/work',
    label: 'Work',
    glyphName: 'starburst',
    sub: `${PROJECTS.length} shipped builds & case studies`,
  },
  {
    href: '/capabilities',
    label: 'Capabilities',
    glyphName: 'pinwheel',
    sub: 'Full-stack, Kafka, fintech & AI delivery',
  },
  {
    href: '/about',
    label: 'About',
    glyphName: 'clover',
    sub: 'Background, timeline & engineering stack',
  },
  {
    href: '/labs',
    label: 'Labs',
    glyphName: 'atom',
    sub: 'Open-source blueprints & ML sandboxes',
  },
  {
    href: '/inquire',
    label: 'Inquire',
    glyphName: 'spark',
    sub: 'Start a conversation or project brief',
  },
];

const AVATAR_QUIPS = [
  "Hey, I'm Saidur!",
  'Kafka topics stay clean!',
  'Shipping APIs & AI apps!',
  "Let's build something real!",
];

const renderSplitChars = (label) =>
  Array.from(label)
    .map((ch, idx) => {
      const safe = ch === ' ' ? '&nbsp;' : escapeHtml(ch);
      return `<span class="ch" style="--i:${idx}">${safe}</span>`;
    })
    .join('');

const getFocusable = (container) =>
  Array.from(
    container.querySelectorAll(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((el) => {
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden';
  });

export const mountHeader = () => {
  const header = document.getElementById('site-header');
  const menuOverlay = document.getElementById('menu-overlay');
  const avatarModal = document.getElementById('avatar-modal');
  const rootEl = document.documentElement;
  const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  header.innerHTML = `
    <div class="top__wrap">
      <div class="mark">
        <button id="open-avatar-btn" class="mark-btn" type="button" aria-label="Open Saidur's interactive avatar">
          <img class="mark-av" src="/assets/avatar_portrait.png" alt="Saidur Rahman 3D avatar" />
        </button>
        <a href="/" data-route class="mark-home" aria-label="saidur.dev home">
          saidur<span class="mark-dot" aria-hidden="true"></span><b>dev</b>
        </a>
      </div>
      <div class="top-actions">
        <a href="/inquire" data-route class="pill pill--signal">Let's build it</a>
        <button
          id="open-menu-btn"
          class="burger"
          type="button"
          aria-label="Open navigation menu"
          aria-expanded="false"
          aria-controls="menu-overlay"
        >
          <span class="burger-lines" aria-hidden="true"><span></span><span></span></span>
        </button>
      </div>
    </div>
  `;

  const menuBtn = document.getElementById('open-menu-btn');
  const avatarBtn = document.getElementById('open-avatar-btn');
  const appEl = document.getElementById('app');
  const footerEl = document.getElementById('site-footer');

  // Ensure closed overlays start inert & hidden from AT
  menuOverlay.inert = true;
  menuOverlay.setAttribute('aria-hidden', 'true');
  avatarModal.inert = true;
  avatarModal.setAttribute('aria-hidden', 'true');

  // Floating frosted pill morph on scroll
  const onScroll = () => {
    rootEl.classList.toggle('scrolled', window.scrollY > 44);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const syncMenuFooterHeight = () => {
    const meta = menuOverlay.querySelector('.menu-meta');
    if (meta) {
      const h = Math.ceil(meta.getBoundingClientRect().height + 24);
      menuOverlay.style.setProperty('--mmh', `${h}px`);
    }
  };

  const renderMenu = (currentPath = '/') => {
    menuOverlay.innerHTML = `
      <div class="menu-stage">
        <nav class="menu-links" aria-label="Main navigation">
          ${NAV_ITEMS.map((item) => {
            const active =
              currentPath === item.href ||
              (item.href !== '/' && currentPath.startsWith(item.href));
            return `
              <a href="${item.href}" data-route class="menu-link ${active ? 'is-active' : ''}">
                <span class="menu-link-label" aria-label="${escapeHtml(item.label)}">${renderSplitChars(item.label)}</span>
                <span class="b">${escapeHtml(item.sub)}</span>
                <span class="mg" aria-hidden="true">${glyph(item.glyphName)}</span>
              </a>
            `;
          }).join('')}
        </nav>
        <div class="menu-face" aria-hidden="true">
          <img src="/assets/footer_wave.png" alt="" />
        </div>
      </div>

      <div class="mm-card" aria-hidden="true">
        <img class="mm-card__av" src="/assets/avatar_portrait.png" alt="" />
        <div class="mm-card__meta">
          <span class="status-pill"><span class="status-dot"></span>Available</span>
          <span class="status-pill">${escapeHtml(PROFILE.location)}</span>
        </div>
      </div>

      <div class="menu-meta">
        <a href="mailto:${escapeHtml(PROFILE.email)}" class="menu-email">${escapeHtml(PROFILE.email)}</a>
        <div class="mm-acts">
          <span class="status-pill"><span class="status-dot"></span>Available</span>
          <span class="status-pill">${escapeHtml(PROFILE.location)}</span>
          <a href="${escapeHtml(PROFILE.githubUrl)}" target="_blank" rel="noopener noreferrer" class="circle-btn" aria-label="GitHub profile">
            ${glyph('github')}
          </a>
          <a href="/inquire" data-route class="pill pill--signal pill--sm">Let's build it</a>
        </div>
      </div>
    `;

    const links = menuOverlay.querySelectorAll('.menu-link');
    links.forEach((link) => {
      link.addEventListener('mouseenter', () => menuOverlay.classList.add('has-hover'));
      link.addEventListener('mouseleave', () => menuOverlay.classList.remove('has-hover'));
      link.addEventListener('focus', () => menuOverlay.classList.add('has-hover'));
      link.addEventListener('blur', () => menuOverlay.classList.remove('has-hover'));
    });

    syncMenuFooterHeight();
  };

  let isMenuOpen = false;
  let isAvatarOpen = false;
  let quipIdx = 0;

  const syncScrollLock = () => {
    const anyOpen = isMenuOpen || isAvatarOpen;
    rootEl.classList.toggle('menu-open', isMenuOpen);
    rootEl.classList.toggle('face-open', isAvatarOpen);
    if (appEl) appEl.inert = anyOpen;
    if (footerEl) footerEl.inert = anyOpen;
  };

  const closeMenu = ({ restoreFocus = false } = {}) => {
    if (!isMenuOpen) return;
    isMenuOpen = false;
    menuOverlay.classList.remove('open', 'has-hover');
    menuOverlay.inert = true;
    menuOverlay.setAttribute('aria-hidden', 'true');
    menuBtn?.setAttribute('aria-expanded', 'false');
    menuBtn?.setAttribute('aria-label', 'Open navigation menu');
    syncScrollLock();
    if (restoreFocus) menuBtn?.focus();
  };

  const closeAvatar = ({ restoreFocus = false } = {}) => {
    if (!isAvatarOpen) return;
    isAvatarOpen = false;
    avatarModal.classList.remove('on');
    avatarModal.inert = true;
    avatarModal.setAttribute('aria-hidden', 'true');
    avatarModal.onmousemove = null;
    syncScrollLock();
    if (restoreFocus) avatarBtn?.focus();
  };

  const openMenu = () => {
    if (isAvatarOpen) closeAvatar();
    renderMenu(window.location.pathname);
    isMenuOpen = true;
    menuOverlay.inert = false;
    menuOverlay.setAttribute('aria-hidden', 'false');
    menuOverlay.scrollTop = 0;
    menuBtn?.setAttribute('aria-expanded', 'true');
    menuBtn?.setAttribute('aria-label', 'Close navigation menu');
    syncScrollLock();
    void menuOverlay.offsetWidth;
    requestAnimationFrame(() => {
      if (!isMenuOpen) return;
      menuOverlay.classList.add('open');
      void menuOverlay.offsetWidth;
      syncMenuFooterHeight();
      const firstLink = menuOverlay.querySelector('.menu-link');
      firstLink?.focus();
    });
  };

  const spawnParticles = (container) => {
    if (!container || reduceMotionQuery.matches) return;
    container.innerHTML = '';
    const palette = ['#f2f0e8', '#10110f', '#c7ff3e', '#d9ff70'];
    const count = 14;
    for (let i = 0; i < count; i += 1) {
      const p = document.createElement('span');
      p.className = 'face-p';
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const dist = 120 + Math.random() * 140;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist;
      const size = 8 + Math.round(Math.random() * 10);
      p.style.setProperty('--dx', `${dx.toFixed(1)}px`);
      p.style.setProperty('--dy', `${dy.toFixed(1)}px`);
      p.style.setProperty('--sz', `${size}px`);
      p.style.setProperty('--pc', palette[i % palette.length]);
      p.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 260)}deg`);
      container.appendChild(p);
    }
    clearTimeout(container._fxTimer);
    container._fxTimer = setTimeout(() => {
      container.innerHTML = '';
    }, 760);
  };

  const openAvatar = () => {
    if (isMenuOpen) closeMenu();

    avatarModal.innerHTML = `
      <div class="face-bg" aria-hidden="true"></div>
      <button id="close-avatar-btn" class="pill pill--outline pill--sm face-x" type="button">Close ✕</button>
      <div id="avatar-bubble" class="face-bubble" aria-live="polite">${escapeHtml(AVATAR_QUIPS[quipIdx])}</div>
      <div class="face-orb">
        <div
          id="avatar-tilt-card"
          class="face-stage"
          role="button"
          tabindex="0"
          aria-label="Click Saidur's avatar to cycle greetings"
        >
          <img src="/assets/avatar_portrait.png" alt="Saidur Rahman smiling 3D portrait" />
        </div>
        <div class="face-glow" aria-hidden="true"></div>
        <div class="face-fx" id="face-fx" aria-hidden="true"></div>
      </div>
      <p class="face-hint">Move around, then click my face</p>
    `;

    // Compute launch offset from header avatar button to viewport center
    const orb = avatarModal.querySelector('.face-orb');
    if (orb && avatarBtn && !reduceMotionQuery.matches) {
      const btnRect = avatarBtn.getBoundingClientRect();
      const targetSize = Math.min(window.innerWidth, window.innerHeight) * 0.78;
      const orbSize = Math.min(targetSize, 680);
      const fx = btnRect.left + btnRect.width / 2 - window.innerWidth / 2;
      const fy = btnRect.top + btnRect.height / 2 - window.innerHeight / 2;
      const fs = Math.max(0.06, btnRect.width / Math.max(1, orbSize));
      orb.style.setProperty('--fx', `${fx.toFixed(1)}px`);
      orb.style.setProperty('--fy', `${fy.toFixed(1)}px`);
      orb.style.setProperty('--fs', fs.toFixed(3));
    }

    isAvatarOpen = true;
    avatarModal.inert = false;
    avatarModal.setAttribute('aria-hidden', 'false');
    syncScrollLock();

    const stage = document.getElementById('avatar-tilt-card');
    const glow = avatarModal.querySelector('.face-glow');
    const bubble = document.getElementById('avatar-bubble');
    const fxHost = document.getElementById('face-fx');

    const handleMove = (e) => {
      if (!stage || !isAvatarOpen || reduceMotionQuery.matches) return;
      const rect = stage.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const nx = Math.max(-1, Math.min(1, (e.clientX - cx) / (rect.width * 0.55)));
      const ny = Math.max(-1, Math.min(1, (e.clientY - cy) / (rect.height * 0.55)));

      stage.style.setProperty('--tx', `${(nx * 10).toFixed(1)}px`);
      stage.style.setProperty('--ty', `${(ny * 8).toFixed(1)}px`);
      stage.style.setProperty('--rx', `${(-ny * 12).toFixed(1)}deg`);
      stage.style.setProperty('--ry', `${(nx * 15).toFixed(1)}deg`);
      stage.style.setProperty('--rz', `${(nx * 2.5).toFixed(1)}deg`);

      if (glow) {
        glow.style.setProperty('--hx', `${(50 + nx * 28).toFixed(1)}%`);
        glow.style.setProperty('--hy', `${(40 + ny * 26).toFixed(1)}%`);
      }
    };

    const handleClickFace = () => {
      quipIdx = (quipIdx + 1) % AVATAR_QUIPS.length;
      if (bubble) {
        bubble.textContent = AVATAR_QUIPS[quipIdx];
        if (!reduceMotionQuery.matches) {
          bubble.classList.remove('pop');
          void bubble.offsetWidth;
          bubble.classList.add('pop');
        }
      }
      if (!reduceMotionQuery.matches && stage) {
        stage.classList.remove('boop');
        void stage.offsetWidth;
        stage.classList.add('boop');
        spawnParticles(fxHost);
      }
    };

    avatarModal.onmousemove = handleMove;
    stage.onclick = handleClickFace;
    stage.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleClickFace();
      }
    };

    void avatarModal.offsetWidth;
    requestAnimationFrame(() => {
      if (!isAvatarOpen) return;
      avatarModal.classList.add('on');
      void avatarModal.offsetWidth;
      stage?.focus();
    });
  };

  header.addEventListener('click', (e) => {
    if (e.target.closest('#open-menu-btn')) {
      if (isMenuOpen) {
        closeMenu({ restoreFocus: true });
      } else {
        openMenu();
      }
    }
    if (e.target.closest('#open-avatar-btn')) {
      openAvatar();
    }
  });

  menuOverlay.addEventListener('click', (e) => {
    if (e.target.closest('a[data-route]')) {
      closeMenu();
    }
  });

  avatarModal.addEventListener('click', (e) => {
    if (e.target.classList.contains('face-bg') || e.target.closest('#close-avatar-btn')) {
      closeAvatar({ restoreFocus: true });
    }
  });

  window.addEventListener('resize', () => {
    if (isMenuOpen) syncMenuFooterHeight();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (isAvatarOpen) closeAvatar({ restoreFocus: true });
      if (isMenuOpen) closeMenu({ restoreFocus: true });
      return;
    }

    if (e.key !== 'Tab') return;

    if (isAvatarOpen) {
      const focusables = getFocusable(avatarModal);
      if (!focusables.length) return;
      const len = focusables.length;
      const idx = focusables.indexOf(document.activeElement);
      const nextIdx =
        idx === -1 ? (e.shiftKey ? len - 1 : 0) : (idx + (e.shiftKey ? -1 : 1) + len) % len;
      e.preventDefault();
      focusables[nextIdx].focus();
      return;
    }

    if (isMenuOpen) {
      const focusables = [menuBtn, ...getFocusable(menuOverlay)].filter(Boolean);
      if (!focusables.length) return;
      const len = focusables.length;
      const idx = focusables.indexOf(document.activeElement);
      const nextIdx =
        idx === -1 ? (e.shiftKey ? len - 1 : 0) : (idx + (e.shiftKey ? -1 : 1) + len) % len;
      e.preventDefault();
      focusables[nextIdx].focus();
    }
  });

  return { closeMenu, closeAvatar };
};
