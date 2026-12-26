import { renderArchVisual } from './visuals.js';
import { glyph, escapeHtml, escapeAttr } from './glyphs.js';

let activeSlides = [];
let activeIdx = 0;
let activeTrigger = null;
let shouldRestoreFocus = true;
let cleanupListeners = null;

const getModal = () => document.getElementById('lightbox-modal');

const formatNum = (n) => String(n).padStart(2, '0');

export const closeLightbox = ({ restoreFocus = true } = {}) => {
  const modal = getModal();
  shouldRestoreFocus = restoreFocus;

  if (modal && modal.open && typeof modal.close === 'function') {
    modal.close();
    return;
  }

  document.documentElement.classList.remove('slb-open');
  document.body.style.overflow = '';
  if (typeof cleanupListeners === 'function') {
    cleanupListeners();
    cleanupListeners = null;
  }

  if (shouldRestoreFocus && activeTrigger && activeTrigger.isConnected && typeof activeTrigger.focus === 'function') {
    activeTrigger.focus();
  }
  activeTrigger = null;
};

export const openLightbox = (slides, startIndex = 0, triggerEl = document.activeElement) => {
  const modal = getModal();
  if (!modal || !Array.isArray(slides) || !slides.length) return;

  activeSlides = slides;
  activeIdx = ((Number(startIndex) || 0) % slides.length + slides.length) % slides.length;
  activeTrigger = triggerEl instanceof HTMLElement ? triggerEl : null;
  shouldRestoreFocus = true;

  const totalStr = formatNum(activeSlides.length);

  modal.innerHTML = `
    <div class="slb-top">
      <span class="slb-count"><b>${formatNum(activeIdx + 1)}</b> / ${totalStr}</span>
      <span class="slb-title">${escapeHtml(activeSlides[activeIdx]?.label || `Slide ${activeIdx + 1}`)}</span>
      <button type="button" class="slb-btn slb-close" id="slb-close" aria-label="Close viewer">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
        </svg>
      </button>
    </div>
    <div class="slb-vp">
      <div class="slb-track">
        ${activeSlides
          .map((slide, idx) => {
            const inner =
              slide.type === 'image'
                ? `<img class="slb-img" src="${escapeAttr(slide.src)}" alt="${escapeAttr(slide.alt || slide.label || '')}" decoding="async" draggable="false" />`
                : `<div class="slb-arch">${renderArchVisual(slide.variant)}</div>`;
            return `<div class="slb-slide${idx === activeIdx ? ' is-on' : ''}" data-idx="${idx}">${inner}</div>`;
          })
          .join('')}
      </div>
      ${
        activeSlides.length > 1
          ? `
            <button type="button" class="slb-btn slb-prev" id="slb-prev" aria-label="Previous slide">${glyph('arrowLeft')}</button>
            <button type="button" class="slb-btn slb-next" id="slb-next" aria-label="Next slide">${glyph('arrowRight')}</button>
          `
          : ''
      }
    </div>
    <div class="slb-dots" role="tablist" aria-label="Slide navigation">
      ${activeSlides
        .map(
          (slide, idx) => `
          <button
            type="button"
            data-idx="${idx}"
            class="${idx === activeIdx ? 'is-on' : ''}"
            aria-label="Slide ${idx + 1}: ${escapeAttr(slide.label || `Slide ${idx + 1}`)}"
            ${idx === activeIdx ? 'aria-current="true"' : ''}
          ></button>
        `
        )
        .join('')}
    </div>
  `;

  const vpEl = modal.querySelector('.slb-vp');
  const trackEl = modal.querySelector('.slb-track');
  const countEl = modal.querySelector('.slb-count');
  const titleEl = modal.querySelector('.slb-title');
  const slideEls = Array.from(modal.querySelectorAll('.slb-slide'));
  const dotEls = Array.from(modal.querySelectorAll('.slb-dots button'));

  const syncSlide = () => {
    if (!trackEl) return;
    const vpWidth = vpEl ? vpEl.clientWidth : 0;
    const offset = vpWidth > 0 ? `${(-activeIdx * vpWidth).toFixed(2)}px` : `${-activeIdx * 100}%`;
    trackEl.style.transform = `translate3d(${offset}, 0, 0)`;

    const slide = activeSlides[activeIdx];
    if (countEl) {
      countEl.innerHTML = `<b>${formatNum(activeIdx + 1)}</b> / ${totalStr}`;
    }
    if (titleEl) {
      titleEl.textContent = slide?.label || `Slide ${activeIdx + 1}`;
    }
    slideEls.forEach((el, idx) => {
      el.classList.toggle('is-on', idx === activeIdx);
    });
    dotEls.forEach((btn, idx) => {
      const isCurrent = idx === activeIdx;
      btn.classList.toggle('is-on', isCurrent);
      if (isCurrent) {
        btn.setAttribute('aria-current', 'true');
      } else {
        btn.removeAttribute('aria-current');
      }
    });
  };

  const goTo = (nextIdx) => {
    if (!activeSlides.length) return;
    activeIdx = ((nextIdx % activeSlides.length) + activeSlides.length) % activeSlides.length;
    syncSlide();
  };

  const step = (delta) => goTo(activeIdx + delta);

  let pointerTracking = false;
  let pointerId = null;
  let startX = 0;
  let startY = 0;
  let didSwipe = false;
  let swipeResetTimer = 0;

  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest('.slb-btn, .slb-dots, .slb-top')) return;
    pointerTracking = true;
    pointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    didSwipe = false;
  };

  const onPointerEnd = (e) => {
    if (!pointerTracking || e.pointerId !== pointerId) return;
    pointerTracking = false;
    pointerId = null;

    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
      didSwipe = true;
      step(dx < 0 ? 1 : -1);
      clearTimeout(swipeResetTimer);
      swipeResetTimer = setTimeout(() => {
        didSwipe = false;
        swipeResetTimer = 0;
      }, 60);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeLightbox({ restoreFocus: true });
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      step(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      step(-1);
    }
  };

  const onModalClick = (e) => {
    if (didSwipe) {
      didSwipe = false;
      return;
    }
    if (e.target.closest('#slb-close')) {
      closeLightbox({ restoreFocus: true });
      return;
    }
    if (e.target.closest('#slb-prev')) {
      step(-1);
      return;
    }
    if (e.target.closest('#slb-next')) {
      step(1);
      return;
    }
    const dotBtn = e.target.closest('.slb-dots button');
    if (dotBtn) {
      goTo(Number(dotBtn.dataset.idx || 0));
      return;
    }
    if (e.target === modal || !e.target.closest('.slb-img, .slb-arch, .slb-btn, .slb-dots, .slb-top')) {
      closeLightbox({ restoreFocus: true });
    }
  };

  const onCancel = (e) => {
    e.preventDefault();
    closeLightbox({ restoreFocus: true });
  };

  const onClose = () => {
    document.documentElement.classList.remove('slb-open');
    document.body.style.overflow = '';
    if (typeof cleanupListeners === 'function') {
      cleanupListeners();
      cleanupListeners = null;
    }

    if (shouldRestoreFocus && activeTrigger && activeTrigger.isConnected && typeof activeTrigger.focus === 'function') {
      activeTrigger.focus();
    }
    activeTrigger = null;
  };

  if (typeof cleanupListeners === 'function') {
    cleanupListeners();
  }

  document.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', syncSlide, { passive: true });
  modal.addEventListener('click', onModalClick);
  modal.addEventListener('cancel', onCancel);
  modal.addEventListener('close', onClose);
  vpEl?.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerEnd);
  window.addEventListener('pointercancel', onPointerEnd);

  cleanupListeners = () => {
    clearTimeout(swipeResetTimer);
    document.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('resize', syncSlide);
    modal.removeEventListener('click', onModalClick);
    modal.removeEventListener('cancel', onCancel);
    modal.removeEventListener('close', onClose);
    vpEl?.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', onPointerEnd);
    window.removeEventListener('pointercancel', onPointerEnd);
  };

  document.documentElement.classList.add('slb-open');
  document.body.style.overflow = 'hidden';

  if (!modal.open && typeof modal.showModal === 'function') {
    modal.showModal();
  }

  syncSlide();
  modal.querySelector('#slb-close')?.focus();
};
