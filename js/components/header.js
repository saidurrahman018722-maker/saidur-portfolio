import { PROFILE } from '../data/profile.js';
import { PROJECTS } from '../data/projects.js';
import { glyph, escapeHtml } from './glyphs.js';

const NAV_ITEMS = [
  { href: '/work', label: 'Work', glyphName: 'starburst', meta: `${PROJECTS.length}` },
  { href: '/capabilities', label: 'Capabilities', glyphName: 'pinwheel', meta: '06' },
  { href: '/about', label: 'About', glyphName: 'clover', meta: '' },
  { href: '/labs', label: 'Labs', glyphName: 'atom', meta: '02' },
  { href: '/inquire', label: 'Inquire', glyphName: 'spark', meta: '' },
];

export const mountHeader = () => {
  const header = document.getElementById('site-header');
  const menuOverlay = document.getElementById('menu-overlay');
  const avatarModal = document.getElementById('avatar-modal');

  header.innerHTML = `
    <div class="top__bar">
      <div class="top__left">
        <button id="open-avatar-btn" class="top__avatar" type="button" aria-label="Open Saidur's avatar">
          <img src="/assets/avatar_portrait.png" alt="Saidur Rahman 3D avatar" />
        </button>
        <a href="/" data-route class="wordmark" aria-label="saidur.dev home">
          saidur<span class="wordmark__dot">.</span><span class="wordmark__ext">dev</span>
        </a>
      </div>
      <div class="top__right">
        <a href="/inquire" data-route class="pill pill--signal pill--sm">Let's build it</a>
        <button id="open-menu-btn" class="menu-btn" type="button" aria-label="Open navigation menu" aria-expanded="false">
          <span class="menu-btn__line"></span>
          <span class="menu-btn__line"></span>
        </button>
      </div>
    </div>
  `;

  // Floating frosted pill morph on scroll
  const onScroll = () => {
    header.classList.toggle('is-scrolled', window.scrollY > 44);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // Render full-screen menu overlay
  const renderMenu = (currentPath = '/') => {
    menuOverlay.innerHTML = `
      <div class="menu-overlay__top">
        <a href="/" data-route class="wordmark">
          saidur<span class="wordmark__dot">.</span><span class="wordmark__ext">dev</span>
        </a>
        <button id="close-menu-btn" class="menu-overlay__close" type="button" aria-label="Close navigation menu">✕</button>
      </div>
      <div class="menu-overlay__body">
        <nav class="menu-nav" aria-label="Main navigation">
          ${NAV_ITEMS.map((item, idx) => {
            const active = currentPath === item.href || (item.href !== '/' && currentPath.startsWith(item.href));
            return `
              <a href="${item.href}" data-route class="menu-nav__link ${active ? 'is-active' : ''}" style="--i:${idx}">
                <span>${escapeHtml(item.label)}</span>
                <span class="menu-nav__glyph" style="color:${active ? 'var(--signal)' : idx % 2 === 0 ? 'var(--signal)' : 'var(--fg)'}">${glyph(item.glyphName)}</span>
                ${item.meta ? `<span class="menu-nav__meta">${escapeHtml(item.meta)}</span>` : ''}
              </a>
            `;
          }).join('')}
        </nav>
        <div class="menu-portrait" aria-hidden="true">
          <div class="menu-portrait__frame">
            <img src="/assets/avatar_portrait.png" alt="" />
          </div>
        </div>
      </div>
      <div class="menu-overlay__bottom">
        <a href="mailto:${escapeHtml(PROFILE.email)}" class="menu-overlay__email">${escapeHtml(PROFILE.email)}</a>
        <div class="menu-overlay__utils">
          <span class="status-pill"><span class="status-dot"></span>Available</span>
          <span class="status-pill">${escapeHtml(PROFILE.location)}</span>
          <a href="${escapeHtml(PROFILE.githubUrl)}" target="_blank" rel="noopener noreferrer" class="circle-btn" aria-label="GitHub profile">
            ${glyph('github')}
          </a>
          <a href="/inquire" data-route class="pill pill--signal pill--sm">Let's build it</a>
        </div>
      </div>
    `;
  };

  const openMenu = () => {
    renderMenu(window.location.pathname);
    menuOverlay.hidden = false;
    document.body.style.overflow = 'hidden';
    document.getElementById('open-menu-btn')?.setAttribute('aria-expanded', 'true');
    document.getElementById('close-menu-btn')?.focus();
  };

  const closeMenu = () => {
    if (menuOverlay.hidden) return;
    menuOverlay.hidden = true;
    document.body.style.overflow = '';
    document.getElementById('open-menu-btn')?.setAttribute('aria-expanded', 'false');
  };

  // Interactive avatar modal
  const AVATAR_QUIPS = [
    "Hey, I'm Saidur!",
    'Shipping APIs & AI apps!',
    'Kafka topics stay clean!',
    "Let's build something real!",
  ];
  let quipIdx = 0;

  const openAvatar = () => {
    avatarModal.innerHTML = `
      <button id="close-avatar-btn" class="pill pill--outline pill--sm avatar-modal__close" type="button">Close ✕</button>
      <div id="avatar-bubble" class="avatar-modal__bubble">${escapeHtml(AVATAR_QUIPS[quipIdx])}</div>
      <div class="avatar-modal__stage">
        <div id="avatar-tilt-card" class="avatar-modal__circle" role="button" tabindex="0" aria-label="Click Saidur's avatar to say hi">
          <img src="/assets/avatar_portrait.png" alt="Saidur Rahman smiling 3D portrait" />
        </div>
      </div>
      <p class="avatar-modal__hint">Move around, then click my face</p>
    `;
    avatarModal.hidden = false;
    document.body.style.overflow = 'hidden';

    const circle = document.getElementById('avatar-tilt-card');
    const bubble = document.getElementById('avatar-bubble');

    const handleMove = (e) => {
      if (!circle || avatarModal.hidden) return;
      const rect = circle.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / 260));
      const dy = Math.max(-1, Math.min(1, (e.clientY - cy) / 260));
      circle.style.transform = `rotateY(${dx * 16}deg) rotateX(${-dy * 14}deg) translateZ(8px)`;
    };

    const handleClickFace = () => {
      quipIdx = (quipIdx + 1) % AVATAR_QUIPS.length;
      if (bubble) bubble.textContent = AVATAR_QUIPS[quipIdx];
      circle.classList.remove('is-wink');
      void circle.offsetWidth;
      circle.classList.add('is-wink');
    };

    avatarModal.onmousemove = handleMove;
    circle.onclick = handleClickFace;
    circle.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleClickFace();
      }
    };
    document.getElementById('close-avatar-btn')?.focus();
  };

  const closeAvatar = () => {
    if (avatarModal.hidden) return;
    avatarModal.hidden = true;
    avatarModal.onmousemove = null;
    document.body.style.overflow = '';
  };

  header.addEventListener('click', (e) => {
    if (e.target.closest('#open-menu-btn')) openMenu();
    if (e.target.closest('#open-avatar-btn')) openAvatar();
  });

  menuOverlay.addEventListener('click', (e) => {
    if (e.target.closest('#close-menu-btn') || e.target.closest('a[data-route]')) {
      closeMenu();
    }
  });

  avatarModal.addEventListener('click', (e) => {
    if (e.target === avatarModal || e.target.closest('#close-avatar-btn')) {
      closeAvatar();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeMenu();
      closeAvatar();
    }
  });

  return { closeMenu, closeAvatar };
};
