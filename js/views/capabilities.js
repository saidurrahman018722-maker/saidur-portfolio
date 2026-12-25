import { CAPABILITIES } from '../data/capabilities.js';
import { getProjectBySlug } from '../data/projects.js';
import { glyph, renderGlyphTitle, escapeHtml } from '../components/glyphs.js';

export const renderCapabilities = () => {
  const html = `
    <section class="page-hero">
      <div class="container">
        <div class="page-hero__split">
          <div>
            ${renderGlyphTitle(
              [
                { type: 'text', value: 'CAP' },
                { type: 'glyph', name: 'pinwheel' },
                { type: 'text', value: 'BILITIES' },
              ],
              { tag: 'h1', sizeClass: 'disp-xl', instant: true }
            )}
          </div>
          <p class="page-hero__copy">
            Six core disciplines covering everything from real-time Kafka backends and fintech APIs to PyTorch computer vision and interactive 3D web experiences.
          </p>
        </div>
      </div>
    </section>

    <section class="sec sec--tight x">
      <div class="container">
        <div class="cap-list">
          ${CAPABILITIES.map(
            (cap) => `
            <article class="cap-row reveal">
              <div class="cap-row__num">${escapeHtml(cap.num)}</div>
              <div>
                <div style="color:var(--signal);width:40px;height:40px;margin-bottom:14px">${glyph(cap.icon)}</div>
                <h2 class="cap-row__title">${escapeHtml(cap.title)}</h2>
              </div>
              <div>
                <p class="cap-row__desc">${escapeHtml(cap.description)}</p>
                <div style="display:flex;flex-wrap:wrap;gap:8px">
                  ${cap.tools.map((t) => `<span class="pill pill--tag">${escapeHtml(t)}</span>`).join('')}
                </div>
                <div class="cap-row__seen">
                  <span>Seen in:</span>
                  ${cap.seenIn
                    .map((slug) => {
                      const proj = getProjectBySlug(slug);
                      return proj
                        ? `<a href="/work/${escapeHtml(proj.slug)}" data-route class="pill pill--outline pill--sm">${escapeHtml(proj.title)} ↗</a>`
                        : '';
                    })
                    .join('')}
                </div>
              </div>
            </article>
          `
          ).join('')}
        </div>
      </div>
    </section>
  `;

  return {
    title: 'Capabilities — saidur.dev',
    html,
    mount: () => {},
  };
};
