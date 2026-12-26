import { PROJECTS, PROJECT_CATEGORIES, countProjectsByCategory } from '../data/projects.js';
import {
  glyph,
  initGlyphSwapHeadings,
  escapeHtml,
  escapeAttr,
} from '../components/glyphs.js';
import { renderCover } from '../components/visuals.js';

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

const renderCards = (list) =>
  list
    .map(
      (p, idx) => `
      <a
        href="/work/${escapeAttr(p.slug)}"
        data-route
        class="pg-card${p.live ? ' live' : ''}${idx % 2 === 1 ? ' low' : ''}"
        aria-label="${escapeAttr(p.title)} — ${escapeAttr(p.subtitle)}"
      >
        <span class="pg-card-media">
          ${renderCover(p.cover, p.title)}
          ${p.live ? '<span class="tag-live" aria-hidden="true"><i aria-hidden="true"></i>Live</span>' : ''}
          <span class="ov" aria-hidden="true">
            <span class="ov-h">
              <span class="ov-t">${renderSplitTitle(p.title)}</span>
              <span class="ov-y">${escapeHtml(p.year)}</span>
            </span>
            <span class="ov-d">${escapeHtml(p.summary)}</span>
            <span class="pill pill-line ov-c">${escapeHtml(p.subtitle)}</span>
          </span>
          <span class="go" aria-hidden="true">
            <svg class="arr" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M4 12 12 4M5 4h7v7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </span>
        </span>
      </a>
    `
    )
    .join('');

export const renderWork = () => {
  const html = `
    <section class="wk-hero">
      <div class="container">
        <h1 class="wk-h gs-ul" data-gs="" aria-label="Work">
          <span class="gw" aria-hidden="true"><span class="g">W</span><span class="g">o</span><span class="g">r</span><span class="g">k</span><span class="wk-dot">.</span></span>
        </h1>
        <p class="wk-lead">
          ${PROJECTS.length} builds spanning real-time messaging, distributed Kafka microservices, fintech rule engines, e-commerce APIs, and live PyTorch computer vision apps.
        </p>
      </div>
    </section>

    <section class="wk-sec x">
      <div class="container">
        <div class="tabs wk-tabs" id="archive-filter-group" role="group" aria-label="Filter archive projects">
          ${PROJECT_CATEGORIES.map(
            (cat, i) => `
            <button
              type="button"
              class="tab"
              data-filter="${escapeAttr(cat)}"
              aria-pressed="${i === 0 ? 'true' : 'false'}"
            >
              ${escapeHtml(cat)}<sup>${countProjectsByCategory(cat)}</sup>
            </button>
          `
          ).join('')}
        </div>

        <div id="archive-grid" class="wk-grid">
          ${renderCards(PROJECTS)}
        </div>

        <div class="works-bottom">
          <span class="legend"><span class="status-dot"></span>Live in production</span>
          <a href="/inquire" data-route class="pill pill--signal pill--sm">Have a project in mind? ${glyph('arrowRight')}</a>
        </div>
      </div>
    </section>
  `;

  const mount = (root) => {
    const group = root.querySelector('#archive-filter-group');
    const grid = root.querySelector('#archive-grid');
    const cleanupGlyphs = initGlyphSwapHeadings(root);

    const onFilterClick = (e) => {
      const btn = e.target.closest('.tab');
      if (!btn || !grid) return;
      const category = btn.dataset.filter || 'All';

      group.querySelectorAll('.tab').forEach((b) => {
        b.setAttribute('aria-pressed', String(b === btn));
      });

      const filtered =
        category === 'All'
          ? PROJECTS
          : PROJECTS.filter((p) => p.categories.includes(category));
      grid.innerHTML = renderCards(filtered);
    };

    group?.addEventListener('click', onFilterClick);

    return () => {
      group?.removeEventListener('click', onFilterClick);
      cleanupGlyphs();
    };
  };

  return {
    title: 'Work — saidur.dev',
    html,
    mount,
  };
};
