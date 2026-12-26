import { PROFILE } from '../data/profile.js';
import {
  glyph,
  renderEmoGlyph,
  renderGlyphSwapHeading,
  initGlyphSwapHeadings,
  renderToolIcon,
  escapeHtml,
} from '../components/glyphs.js';

const splitChars = (text) =>
  [...text].map((ch) => `<span class="g">${escapeHtml(ch)}</span>`).join('');

export const renderAbout = () => {
  const html = `
    <section class="pg-hero">
      <div class="container">
        <h1 class="pg-h gs-ul" data-gs="" aria-label="About">
          <span class="gw" aria-hidden="true">${splitChars('AB')}<span class="glyph-inline">${glyph('squareCircle')}</span>${splitChars('UT')}</span>
        </h1>
        <p class="pg-lead">
          ${escapeHtml(PROFILE.role)} based in ${escapeHtml(PROFILE.location)}. Building across real-time systems, fintech engines, computer vision, and interactive 3D web.
        </p>
      </div>
    </section>

    <section class="pg-sec x">
      <div class="container ab-intro about-page-intro">
        <div>
          <div class="story about-editorial__copy">
            ${PROFILE.bioParagraphs
              .map((p) => `<p>${renderEmoGlyph(p.glyph)} ${escapeHtml(p.text)}</p>`)
              .join('')}
          </div>
          <div class="ab-acts">
            <a href="/work" data-route class="pill pill--signal">View selected work ${glyph('arrowRight')}</a>
            <a href="${escapeHtml(PROFILE.githubUrl)}" target="_blank" rel="noopener noreferrer" class="pill pill--outline">GitHub Profile ↗</a>
          </div>
        </div>

        <figure class="ab-fig about-page-portrait">
          <img src="/assets/capability_builder.png" alt="3D illustration of Saidur Rahman assembling software architecture blocks" decoding="async" />
        </figure>
      </div>
    </section>

    <section class="pg-sec pg-dark x">
      <div class="container">
        ${renderGlyphSwapHeading('How I got here', { tag: 'h2', className: 'pg-h2' })}
        <ol class="ab-ch">
          ${PROFILE.timeline
            .map(
              (item) => `
            <li class="timeline-row reveal">
              <span class="ab-ch-n">${escapeHtml(item.num)}</span>
              <div>
                <div class="ab-ch-period">${escapeHtml(item.period)}</div>
                <h3 class="ab-ch-t">${escapeHtml(item.title)}</h3>
              </div>
              <p class="ab-ch-b">${escapeHtml(item.body)}</p>
            </li>
          `
            )
            .join('')}
        </ol>
      </div>
    </section>

    <section class="pg-sec x">
      <div class="container">
        ${renderGlyphSwapHeading('Toolbox', { tag: 'h2', className: 'pg-h2' })}
        <div class="ab-sk">
          ${PROFILE.toolbox
            .map(
              (cat) => `
            <div class="toolbox-card reveal">
              <h3>${escapeHtml(cat.group)}</h3>
              <ul class="tb">
                ${cat.items
                  .map(
                    (it) => `
                  <li class="tb-i" tabindex="0">
                    ${renderToolIcon(it)}
                    <span class="tb-name">${escapeHtml(it)}</span>
                    <span class="tb-tip" aria-hidden="true">${escapeHtml(it)}</span>
                  </li>
                `
                  )
                  .join('')}
              </ul>
            </div>
          `
            )
            .join('')}
        </div>

        ${renderGlyphSwapHeading('Industries', { tag: 'h2', className: 'pg-h2 ab-ind-h' })}
        <p class="ab-ind">
          ${PROFILE.industries
            .map((ind) => `<span>${escapeHtml(ind)}</span>`)
            .join('<i aria-hidden="true">/</i>')}
        </p>
      </div>
    </section>
  `;

  return {
    title: 'About — saidur.dev',
    html,
    mount: (root) => initGlyphSwapHeadings(root),
  };
};
