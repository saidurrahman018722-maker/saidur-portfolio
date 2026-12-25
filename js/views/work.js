import { PROJECTS, PROJECT_CATEGORIES, countProjectsByCategory } from '../data/projects.js';
import { glyph, renderGlyphTitle, escapeHtml } from '../components/glyphs.js';
import { renderCover } from '../components/visuals.js';

const renderCards = (list) =>
  list
    .map(
      (p) => `
      <a href="/work/${escapeHtml(p.slug)}" data-route class="work-card">
        <div class="work-card__media">
          ${renderCover(p.cover, p.title)}
        </div>
        <div class="work-card__caption">
          <div>
            <div class="work-card__title">
              <span>${escapeHtml(p.title)}</span>
              ${p.live ? '<span class="status-dot" title="Live in production"></span>' : ''}
            </div>
            <div class="work-card__sub">${escapeHtml(p.subtitle)}</div>
          </div>
          <div class="work-card__meta">
            <span>${escapeHtml(p.year)}</span>
            <span style="color:var(--signal);width:20px;height:20px;display:inline-flex">${glyph('arrowNe')}</span>
          </div>
        </div>
      </a>
    `
    )
    .join('');

export const renderWork = () => {
  const html = `
    <section class="page-hero">
      <div class="container">
        <div class="page-hero__split">
          <div>
            ${renderGlyphTitle(
              [
                { type: 'text', value: 'W' },
                { type: 'glyph', name: 'spark' },
                { type: 'text', value: 'RK.' },
              ],
              { tag: 'h1', sizeClass: 'disp-xl', instant: true }
            )}
          </div>
          <p class="page-hero__copy">
            ${PROJECTS.length} builds spanning real-time messaging, distributed Kafka microservices, fintech rule engines, e-commerce APIs, and live PyTorch computer vision apps.
          </p>
        </div>
      </div>
    </section>

    <section class="sec sec--tight x">
      <div class="container">
        <div class="filter-group" id="archive-filter-group" role="group" aria-label="Filter archive projects">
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

        <div id="archive-grid" class="archive-grid">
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

    group?.addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-pill');
      if (!btn || !grid) return;
      const category = btn.dataset.filter || 'All';

      group.querySelectorAll('.filter-pill').forEach((b) => {
        const isActive = b === btn;
        b.classList.toggle('is-active', isActive);
        b.setAttribute('aria-pressed', String(isActive));
      });

      const filtered = category === 'All'
        ? PROJECTS
        : PROJECTS.filter((p) => p.categories.includes(category));
      grid.innerHTML = renderCards(filtered);
    });
  };

  return {
    title: 'Work — saidur.dev',
    html,
    mount,
  };
};
