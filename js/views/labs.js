import { LABS, getLabBySlug } from '../data/labs.js';
import { PROFILE } from '../data/profile.js';
import {
  glyph,
  renderGlyphSwapHeading,
  renderStamp,
  renderLabTechIcon,
  initGlyphSwapHeadings,
  escapeHtml,
} from '../components/glyphs.js';
import { renderLabPreview } from '../components/visuals.js';

const renderLabsHeading = () =>
  renderGlyphSwapHeading('Labs', { tag: 'h1', className: 'wk-h', underline: true }).replace(
    '</h1>',
    '<span class="wk-dot">.</span></h1>'
  );

export const renderLabs = () => {
  const html = `
    <section class="wk-hero lab-hero">
      <div class="container">
        ${renderLabsHeading()}
        <p class="wk-lead">
          Open-source blueprints, event-driven sandboxes, and Python/ML experiments designed to learn, fork, and expand into real systems.
        </p>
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
    mount: (root) => initGlyphSwapHeadings(root),
  };
};

export const renderLabDetail = (slug) => {
  const lab = getLabBySlug(slug);
  if (!lab) {
    return renderLabs();
  }

  const bestFor = lab.bestFor || lab.subtitle || 'Learning & Forking';
  const year = lab.year || PROFILE.year;
  const price = lab.price || lab.status || 'Open source';

  const html = `
    <article class="cs lab">
      <header class="cs-head lab-head">
        <div class="container">
          <div class="cs-top case-topbar">
            <a href="/labs" data-route class="pill pill--outline pill--sm">${glyph('arrowLeft')} All labs</a>
            <span class="case-counter">${escapeHtml(lab.id)} · ${escapeHtml(lab.repoTag)}</span>
            <div class="case-nav-pills">
              <a href="${escapeHtml(lab.repoUrl)}" target="_blank" rel="noopener noreferrer" class="pill pill--signal pill--sm">Open on GitHub ↗</a>
            </div>
          </div>

          <div class="intro cs-intro">
            <span><b>${escapeHtml(lab.id)}</b> <span class="muted">${escapeHtml(lab.eyebrow)}</span></span>
            <div class="cs-intro-meta">
              <span class="status-pill"><span class="status-dot"></span>${escapeHtml(lab.status)}</span>
              <span class="pill pill--tag">${escapeHtml(year)}</span>
            </div>
          </div>

          ${renderGlyphSwapHeading(lab.title, { tag: 'h1', className: 'cs-h', underline: true })}

          <div class="cs-lede">
            <p class="cs-story">${escapeHtml(lab.description)}</p>
            ${renderStamp('FORK ON GITHUB ↗ VIEW SOURCE ↗ ', {
              id: `lab-stamp-${lab.slug}`,
              href: lab.repoUrl,
              icon: 'arrowNe',
              label: `Open ${lab.title} on GitHub`,
              variant: 'ring',
              fullRing: true,
            })}
          </div>

          <dl class="cs-facts lab-facts" aria-label="Lab info">
            <div>
              <dt>Repo</dt>
              <dd>${escapeHtml(lab.repoTag)}</dd>
            </div>
            <div>
              <dt>Best for</dt>
              <dd>${escapeHtml(bestFor)}</dd>
            </div>
            <div>
              <dt>Year</dt>
              <dd>${escapeHtml(year)}</dd>
            </div>
            <div>
              <dt>Price</dt>
              <dd>${escapeHtml(price)}</dd>
            </div>
            <div>
              <dt>Links</dt>
              <dd>
                <div class="cs-facts-links">
                  ${lab.liveUrl ? `<a href="${escapeHtml(lab.liveUrl)}" target="_blank" rel="noopener noreferrer">Live App ↗</a>` : ''}
                  <a href="${escapeHtml(lab.repoUrl)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
                </div>
              </dd>
            </div>
          </dl>
        </div>
      </header>

      <figure class="cs-hero">
        ${renderLabPreview(lab)}
      </figure>

      <section class="cs-problem lab-why x">
        <div class="container reveal">
          <div class="cs-problem-k"><span>01</span> / Why it exists</div>
          <p class="cs-problem-t">
            <span class="cs-problem-g">${glyph(lab.variant === 'python' ? 'atom' : 'pinwheel')}</span>${escapeHtml(lab.why)}
          </p>
        </div>
      </section>

      <section class="cs-sec cs-solve lab-inside x">
        <div class="container">
          <div class="cs-solve-l reveal">
            <div class="cs-sec-k"><span>02</span> / What you get</div>
            ${renderGlyphSwapHeading("What's inside", { tag: 'h2', className: 'cs-sec-h', underline: true })}
            <p>${escapeHtml(lab.subtitle)}</p>
          </div>
          <ol class="lab-feats reveal">
            ${lab.whatYouGet
              .map(
                (item, idx) => `
                <li class="cs-feat">
                  <div class="cs-feat-head">
                    <span class="cs-feat-n">${escapeHtml(item.num)}</span>
                    <span class="cs-feat-g">${glyph(idx % 2 === 0 ? 'cross' : 'spark')}</span>
                  </div>
                  <div>
                    <h3 class="cs-feat-t">${escapeHtml(item.title)}</h3>
                    <p class="cs-feat-d">${escapeHtml(item.body)}</p>
                  </div>
                </li>
              `
              )
              .join('')}
          </ol>
        </div>
      </section>

      <section class="cs-sec lab-sec x">
        <div class="container reveal">
          <div class="cs-sec-k"><span>03</span> / Tech &amp; tags</div>
          <h2 class="cs-sec-h">Built with</h2>
          <ul class="lx-stack" aria-label="Built with">
            ${lab.tags
              .map(
                (tag) =>
                  `<li class="lx-tech" title="${escapeHtml(tag)}">${renderLabTechIcon(tag)}<span class="sr-only">${escapeHtml(tag)}</span></li>`
              )
              .join('')}
          </ul>
          <div class="tech-badges-row">
            ${lab.tags.map((t) => `<span class="tech-badge"><span class="tech-badge__dot"></span>${escapeHtml(t)}</span>`).join('')}
          </div>
        </div>
      </section>
    </article>
  `;

  return {
    title: `${lab.title} — Labs | saidur.dev`,
    html,
    mount: (root) => initGlyphSwapHeadings(root),
  };
};
