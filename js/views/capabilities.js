import { CAPABILITIES } from '../data/capabilities.js';
import { getProjectBySlug } from '../data/projects.js';
import {
  glyph,
  renderEmoGlyph,
  renderGlyphSwapHeading,
  initGlyphSwapHeadings,
  escapeHtml,
} from '../components/glyphs.js';

const splitChars = (text) =>
  [...text].map((ch) => `<span class="g">${escapeHtml(ch)}</span>`).join('');

export const renderCapabilities = () => {
  const html = `
    <section class="pg-hero">
      <div class="container page-hero__split">
        <div>
          <h1 class="pg-h gs-ul" data-gs="" aria-label="Capabilities">
            <span class="gw" aria-hidden="true">${splitChars('CAP')}<span class="glyph-inline">${glyph('pinwheel')}</span>${splitChars('BILITIES')}</span>
          </h1>
        </div>
        <p class="pg-lead page-hero__copy">
          Six core disciplines covering everything from real-time Kafka backends and fintech APIs to PyTorch computer vision and interactive 3D web experiences.
        </p>
      </div>
    </section>

    <section class="pg-sec x">
      <div class="container">
        <div class="cap-list">
          ${CAPABILITIES.map(
            (cap) => `
            <article class="cp-row cap-row reveal">
              <figure class="cp-img">
                <img src="/assets/capability_builder.png" alt="3D illustration for ${escapeHtml(cap.title)}" decoding="async" />
                <span class="cp-badge" aria-hidden="true">${renderEmoGlyph(cap.icon)}</span>
              </figure>
              <div class="cp-txt">
                <span class="cp-n">${escapeHtml(cap.num)}</span>
                ${renderGlyphSwapHeading(cap.title, {
                  tag: 'h2',
                  className: 'cp-h cap-row__title',
                  underline: false,
                })}
                <p class="cp-d cap-row__desc">${escapeHtml(cap.description)}</p>
                <div class="cs-pills">
                  ${cap.tools.map((t) => `<span class="pill pill--tag">${escapeHtml(t)}</span>`).join('')}
                </div>
                <p class="cp-seen cap-row__seen">Seen in</p>
                <div class="cs-pills">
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
    mount: (root) => initGlyphSwapHeadings(root),
  };
};
