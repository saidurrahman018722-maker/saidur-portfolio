import { PROFILE } from '../data/profile.js';
import { renderGlyphTitle, renderGlyphInline, escapeHtml, glyph } from '../components/glyphs.js';

export const renderAbout = () => {
  const html = `
    <section class="page-hero">
      <div class="container">
        <div class="about-page-intro">
          <div>
            ${renderGlyphTitle(
              [
                { type: 'text', value: 'AB' },
                { type: 'glyph', name: 'squareCircle' },
                { type: 'text', value: 'UT' },
              ],
              { tag: 'h1', sizeClass: 'disp-xl', instant: true }
            )}
            <div class="about-editorial__copy" style="margin-top:28px">
              ${PROFILE.bioParagraphs
                .map(
                  (p) =>
                    `<p>${renderGlyphInline(p.glyph, 'glyph-inline--text')} ${escapeHtml(p.text)}</p>`
                )
                .join('')}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:28px">
              <a href="/work" data-route class="pill pill--signal">View selected work ${glyph('arrowRight')}</a>
              <a href="${escapeHtml(PROFILE.githubUrl)}" target="_blank" rel="noopener noreferrer" class="pill pill--outline">GitHub Profile ↗</a>
            </div>
          </div>

          <div class="about-page-portrait">
            <img src="/assets/capability_builder.png" alt="3D illustration of Saidur Rahman assembling software architecture blocks" />
          </div>
        </div>
      </div>
    </section>

    <section class="sec x">
      <div class="container">
        <div class="case-section-num">01 / How I got here</div>
        ${renderGlyphTitle([{ type: 'text', value: 'ENGINEERING PATH' }], { tag: 'h2', sizeClass: 'disp-md' })}
        <div class="timeline-list">
          ${PROFILE.timeline
            .map(
              (item) => `
              <div class="timeline-row reveal">
                <span class="case-section-num" style="margin:0">${escapeHtml(item.num)}</span>
                <div>
                  <div style="font-family:var(--font-mono);font-size:0.78rem;color:var(--muted);margin-bottom:4px">${escapeHtml(item.period)}</div>
                  <h3 style="font-family:var(--font-display);font-size:1.3rem;font-weight:700;letter-spacing:-0.025em">${escapeHtml(item.title)}</h3>
                </div>
                <p style="color:var(--muted-strong);font-size:1.02rem;line-height:1.6">${escapeHtml(item.body)}</p>
              </div>
            `
            )
            .join('')}
        </div>
      </div>
    </section>

    <section class="sec x">
      <div class="container">
        <div class="case-section-num">02 / Toolbox</div>
        ${renderGlyphTitle([{ type: 'text', value: 'STACK & TOOLS' }], { tag: 'h2', sizeClass: 'disp-md' })}
        <div class="toolbox-grid reveal">
          ${PROFILE.toolbox
            .map(
              (cat) => `
              <div class="toolbox-card">
                <h3 class="toolbox-card__title">${escapeHtml(cat.group)}</h3>
                <div class="toolbox-card__items">
                  ${cat.items.map((it) => `<span class="pill pill--tag">${escapeHtml(it)}</span>`).join('')}
                </div>
              </div>
            `
            )
            .join('')}
        </div>
      </div>
    </section>
  `;

  return {
    title: 'About — saidur.dev',
    html,
    mount: () => {},
  };
};
