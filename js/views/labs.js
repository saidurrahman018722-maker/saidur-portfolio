import { LABS, getLabBySlug } from '../data/labs.js';
import { glyph, renderGlyphTitle, renderLabTechIcon, escapeHtml } from '../components/glyphs.js';
import { renderLabPreview } from '../components/visuals.js';

export const renderLabs = () => {
  const html = `
    <section class="page-hero">
      <div class="container">
        <div class="page-hero__split">
          <div>
            ${renderGlyphTitle(
              [
                { type: 'text', value: 'L' },
                { type: 'glyph', name: 'clover' },
                { type: 'text', value: 'BS.' },
              ],
              { tag: 'h1', sizeClass: 'disp-xl', instant: true }
            )}
          </div>
          <p class="page-hero__copy">
            Open-source blueprints, event-driven sandboxes, and Python/ML experiments designed to learn, fork, and expand into real systems.
          </p>
        </div>
      </div>
    </section>

    <section class="sec sec--tight labs x">
      <div class="container">
        <div class="lx">
          ${LABS.map((lab) => {
            const slug = escapeHtml(lab.slug);
            return `
              <article class="lx-card">
                <a class="lx-shot" href="/labs/${slug}" data-route aria-label="${escapeHtml(lab.title)}: ${escapeHtml(lab.subtitle)}">
                  ${renderLabPreview(lab, { showTopBar: false })}
                  <span class="lx-badge"><i aria-hidden="true"></i>${escapeHtml(lab.status)}</span>
                </a>
                <div class="lx-body">
                  <span class="lx-n lab-mono">${escapeHtml(lab.eyebrow)}</span>
                  <h2 class="lx-t"><a href="/labs/${slug}" data-route>${escapeHtml(lab.title)}</a></h2>
                  <p class="lx-d">${escapeHtml(lab.description)}</p>
                  <ul class="lx-stack" aria-label="Built with">
                    ${lab.tags
                      .map(
                        (tag) =>
                          `<li class="lx-tech" title="${escapeHtml(tag)}">${renderLabTechIcon(tag)}<span class="sr-only">${escapeHtml(tag)}</span></li>`
                      )
                      .join('')}
                  </ul>
                  <div class="lx-acts">
                    <a href="/labs/${slug}" data-route class="pill pill--signal pill--sm">Read the lab →</a>
                    <a href="${escapeHtml(lab.repoUrl)}" target="_blank" rel="noopener noreferrer" class="pill pill-line pill--sm">GitHub ↗</a>
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      </div>
    </section>
  `;

  return {
    title: 'Labs — saidur.dev',
    html,
    mount: () => {},
  };
};

export const renderLabDetail = (slug) => {
  const lab = getLabBySlug(slug);
  if (!lab) {
    return renderLabs();
  }

  const html = `
    <section class="page-hero">
      <div class="container">
        <div class="case-topbar" style="padding-top:0">
          <a href="/labs" data-route class="pill pill--outline pill--sm">${glyph('arrowLeft')} All labs</a>
          <span class="case-counter">${escapeHtml(lab.id)} · ${escapeHtml(lab.repoTag)}</span>
          <a href="${escapeHtml(lab.repoUrl)}" target="_blank" rel="noopener noreferrer" class="pill pill--signal pill--sm">Open on GitHub ↗</a>
        </div>

        ${renderGlyphTitle(
          [
            { type: 'text', value: lab.id + ' ' },
            { type: 'glyph', name: lab.variant === 'python' ? 'atom' : 'pinwheel' },
          ],
          { tag: 'h1', sizeClass: 'disp-xl', instant: true }
        )}

        <h2 class="disp disp-md" style="margin-top:24px">${escapeHtml(lab.title)}</h2>
        <p class="hero__lead" style="margin-top:16px;max-width:740px">${escapeHtml(lab.description)}</p>

        <figure class="case-hero-figure" style="margin-top:32px;max-width:860px">
          ${renderLabPreview(lab)}
        </figure>
      </div>
    </section>

    <section class="sec sec--tight x">
      <div class="container">
        <div class="case-section-num">01 // Why it exists</div>
        <p class="case-problem" style="font-size:clamp(1.3rem,2.4vw,2.1rem)">${escapeHtml(lab.why)}</p>
      </div>
    </section>

    <section class="sec x">
      <div class="container">
        <div class="case-section-num">02 // What you get</div>
        <div class="solution-cards" style="margin-top:24px">
          ${lab.whatYouGet
            .map(
              (item, idx) => `
              <article class="solution-card ${idx === 1 ? 'solution-card--lime' : ''}">
                <div class="solution-card__head">
                  <span class="solution-card__num">${escapeHtml(item.num)}</span>
                  <span class="solution-card__glyph">${glyph(idx % 2 === 0 ? 'cross' : 'spark')}</span>
                </div>
                <div>
                  <h3 class="solution-card__title">${escapeHtml(item.title)}</h3>
                  <p class="solution-card__body">${escapeHtml(item.body)}</p>
                </div>
              </article>
            `
            )
            .join('')}
        </div>

        <div style="margin-top:36px">
          <div class="case-section-num">03 // Tech &amp; tags</div>
          <div class="tech-badges-row">
            ${lab.tags.map((t) => `<span class="tech-badge"><span class="tech-badge__dot"></span>${escapeHtml(t)}</span>`).join('')}
          </div>
        </div>
      </div>
    </section>
  `;

  return {
    title: `${lab.title} — Labs | saidur.dev`,
    html,
    mount: () => {},
  };
};
