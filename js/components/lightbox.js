import { renderArchVisual } from './visuals.js';
import { escapeHtml } from './glyphs.js';

let activeSlides = [];
let activeIdx = 0;

export const openLightbox = (slides, startIndex = 0) => {
  const modal = document.getElementById('lightbox-modal');
  if (!modal || !slides.length) return;
  activeSlides = slides;
  activeIdx = startIndex;

  const render = () => {
    const slide = activeSlides[activeIdx];
    const stageContent = slide.type === 'image'
      ? `<img src="${escapeHtml(slide.src)}" alt="${escapeHtml(slide.alt || slide.label || '')}" />`
      : renderArchVisual(slide.variant);

    modal.innerHTML = `
      <div class="lightbox__stage">${stageContent}</div>
      <div class="lightbox__bar">
        <span class="lightbox__caption">${escapeHtml(slide.label || `Slide ${activeIdx + 1} / ${activeSlides.length}`)} (${activeIdx + 1} / ${activeSlides.length})</span>
        <div style="display:flex;gap:10px;align-items:center">
          <button id="lb-prev" class="pill pill--outline pill--sm" type="button">← Prev</button>
          <button id="lb-next" class="pill pill--outline pill--sm" type="button">Next →</button>
          <button id="lb-close" class="pill pill--signal pill--sm" type="button">Close ✕</button>
        </div>
      </div>
    `;
  };

  const close = () => {
    modal.hidden = true;
    document.body.style.overflow = '';
    document.removeEventListener('keydown', onKey);
  };

  const step = (delta) => {
    activeIdx = (activeIdx + delta + activeSlides.length) % activeSlides.length;
    render();
  };

  const onKey = (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  };

  modal.onclick = (e) => {
    if (e.target === modal || e.target.closest('#lb-close')) close();
    if (e.target.closest('#lb-prev')) step(-1);
    if (e.target.closest('#lb-next')) step(1);
  };

  render();
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
  document.addEventListener('keydown', onKey);
};
