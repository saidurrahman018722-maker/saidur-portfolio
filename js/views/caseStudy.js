import { PROJECTS, getProjectBySlug } from '../data/projects.js';
import {
  glyph,
  renderHeroGlyph,
  renderGlyphInline,
  renderGlyphSwapHeading,
  initGlyphSwapHeadings,
  renderStamp,
  escapeHtml,
  escapeAttr,
} from '../components/glyphs.js';
import { renderCover, renderArchVisual } from '../components/visuals.js';
import { openLightbox, closeLightbox } from '../components/lightbox.js';

const renderCaseSwapTitle = (parts, fallbackTitle) => {
  if (!Array.isArray(parts) || !parts.length) {
    return renderGlyphSwapHeading(fallbackTitle, { tag: 'h1', className: 'cs-h' });
  }

  // Group contiguous non-space tokens (text + inline glyphs) into .gw word wrappers
  const words = [];
  let current = [];

  for (const part of parts) {
    if (part.type === 'glyph') {
      current.push(renderGlyphInline(part.name, part.size === 'sm' ? 'glyph-inline--sm' : ''));
      continue;
    }

    const segments = String(part.value || '').split(/(\s+)/);
    for (const seg of segments) {
      if (!seg) continue;
      if (/^\s+$/.test(seg)) {
        if (current.length) {
          words.push({ type: 'word', html: current.join('') });
          current = [];
        }
        words.push({ type: 'space', text: seg });
      } else {
        const chars = [...seg]
          .map((ch) => `<span class="g">${escapeHtml(ch)}</span>`)
          .join('');
        current.push(chars);
      }
    }
  }

  if (current.length) {
    words.push({ type: 'word', html: current.join('') });
  }

  const inner = words
    .map((item) =>
      item.type === 'space'
        ? `<span>${escapeHtml(item.text)}</span>`
        : `<span class="gw" aria-hidden="true">${item.html}</span>`
    )
    .join('');

  return `<h1 class="cs-h gs-ul" data-gs="" aria-label="${escapeAttr(fallbackTitle)}">${inner}</h1>`;
};

export const renderCaseStudy = (slug) => {
  const project = getProjectBySlug(slug);
  if (!project) {
    return {
      title: 'Project Not Found — saidur.dev',
      html: `
        <section class="wk-hero">
          <div class="container">
            ${renderGlyphSwapHeading('Not found', { tag: 'h1', className: 'cs-h' })}
            <p class="wk-lead">That case study does not exist.</p>
            <div style="margin-top:28px">
              <a href="/work" data-route class="pill pill--signal">← Back to all work</a>
            </div>
          </div>
        </section>
      `,
      mount: (root) => initGlyphSwapHeadings(root),
    };
  }

  const idx = PROJECTS.findIndex((p) => p.slug === project.slug);
  const prev = PROJECTS[(idx - 1 + PROJECTS.length) % PROJECTS.length];
  const next = PROJECTS[(idx + 1) % PROJECTS.length];
  const related = (project.related || []).map(getProjectBySlug).filter(Boolean);

  const html = `
    <article class="cs">
      <header class="cs-head">
        <div class="container">
          <div class="cs-top case-topbar">
            <a href="/work" data-route class="pill pill--outline pill--sm">${glyph('arrowLeft')} All work</a>
            <span class="case-counter">CASE ${escapeHtml(project.index)} / ${String(PROJECTS.length).padStart(2, '0')}</span>
            <div class="case-nav-pills">
              <a href="/work/${escapeAttr(prev.slug)}" data-route class="pill pill--outline pill--sm">← ${escapeHtml(prev.title)}</a>
              <a href="/work/${escapeAttr(next.slug)}" data-route class="pill pill--outline pill--sm">${escapeHtml(next.title)} →</a>
            </div>
          </div>

          <div class="intro cs-intro">
            <div>
              <b>${escapeHtml(project.title)}</b>
              <span class="muted">${escapeHtml(project.subtitle)}</span>
            </div>
            <div class="cs-intro-meta">
              <span class="status-pill">${project.live ? '<span class="status-dot"></span>' : ''}${escapeHtml(project.status)}</span>
              <span class="pill pill--tag">${escapeHtml(project.year)}</span>
              <span class="pill pill--tag">${escapeHtml(project.industry)}</span>
            </div>
          </div>

          ${renderCaseSwapTitle(project.glyphTitle, project.title)}

          <div class="cs-lede">
            <p class="cs-story">${escapeHtml(project.summary)}</p>
            ${renderStamp(
              project.liveUrl ? 'VISIT LIVE DEMO ✳ OPEN APP ✳ ' : 'VIEW SOURCE CODE ✳ GITHUB ✳ ',
              {
                id: `case-stamp-${project.slug}`,
                href: project.liveUrl || project.repoUrl,
                icon: 'arrowNe',
                label: project.liveUrl
                  ? `Visit live demo for ${project.title}`
                  : `View ${project.title} source code on GitHub`,
                variant: 'ring',
                fullRing: true,
              }
            )}
          </div>

          <dl class="cs-facts" aria-label="Project info">
            <div>
              <dt>Context</dt>
              <dd>${escapeHtml(project.clientOrContext)}</dd>
            </div>
            <div>
              <dt>Role</dt>
              <dd>${escapeHtml(project.role)}</dd>
            </div>
            <div>
              <dt>When</dt>
              <dd>${escapeHtml(project.year)}</dd>
            </div>
            <div>
              <dt>Industry</dt>
              <dd>${escapeHtml(project.industry)}</dd>
            </div>
            <div>
              <dt>Links</dt>
              <dd class="cs-facts-links">
                ${project.liveUrl ? `<a href="${escapeAttr(project.liveUrl)}" target="_blank" rel="noopener noreferrer">Live App ↗</a>` : ''}
                <a href="${escapeAttr(project.repoUrl)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
              </dd>
            </div>
          </dl>
        </div>
      </header>

      <figure class="cs-hero">
        ${renderCover(project.cover, project.title)}
      </figure>

      <section class="cs-problem x">
        <div class="container reveal">
          <div class="cs-problem-k"><span>01</span> / Problem</div>
          <p class="cs-problem-t">
            <span class="cs-problem-g" aria-hidden="true">${renderHeroGlyph('burst', { spin: true })}</span>${escapeHtml(project.problem)}
          </p>
        </div>
      </section>

      <section class="cs-sec cs-solve x">
        <div class="container">
          <div class="cs-solve-l reveal">
            <div class="cs-sec-k"><span>02</span> / Solution</div>
            ${renderGlyphSwapHeading('How I solved it', { tag: 'h2', className: 'cs-sec-h' })}
            <p>${escapeHtml(project.solutionIntro)}</p>
          </div>
          <ol class="cs-feats reveal">
            ${project.solutions
              .map(
                (card) => `
                <li class="cs-feat">
                  <div class="cs-feat-head">
                    <span class="cs-feat-n">${escapeHtml(card.num)}</span>
                    <span class="cs-feat-g" aria-hidden="true">${glyph(card.glyph)}</span>
                  </div>
                  <div>
                    <h3 class="cs-feat-t">${escapeHtml(card.title)}</h3>
                    <p class="cs-feat-d">${escapeHtml(card.body)}</p>
                  </div>
                </li>
              `
              )
              .join('')}
          </ol>
        </div>
      </section>

      <section class="cs-sec x">
        <div class="container reveal">
          <div class="cs-sec-k"><span>03</span> / Tech &amp; tools</div>
          ${renderGlyphSwapHeading('Built with', { tag: 'h2', className: 'cs-sec-h' })}
          <div class="tech-badges-row">
            ${project.tech
              .map(
                (t) =>
                  `<span class="tech-badge"><span class="tech-badge__dot"></span>${escapeHtml(t)}</span>`
              )
              .join('')}
          </div>
        </div>
      </section>

      <section class="cs-sec x">
        <div class="container">
          <div class="shots">
            <div class="shots-head reveal">
              <div>
                <div class="cs-sec-k"><span>04</span> / Architecture &amp; Screens</div>
                ${renderGlyphSwapHeading('The work', { tag: 'h2', className: 'cs-sec-h' })}
              </div>
              <div class="shots-nav">
                <button id="carousel-prev" class="circle-btn" type="button" aria-label="Previous slide">${glyph('arrowLeft')}</button>
                <button id="carousel-next" class="circle-btn" type="button" aria-label="Next slide">${glyph('arrowRight')}</button>
              </div>
            </div>

            <div class="shots-vp">
              <div class="shots-track" id="carousel-track">
                ${project.slides
                  .map(
                    (slide, i) => `
                    <button
                      type="button"
                      class="shots-slide"
                      data-slide-idx="${i}"
                      aria-label="Open slide in full screen: ${escapeAttr(slide.label)}"
                    >
                      ${
                        slide.type === 'image'
                          ? `<img src="${escapeAttr(slide.src)}" alt="${escapeAttr(slide.alt || slide.label)}" decoding="async" />`
                          : renderArchVisual(slide.variant)
                      }
                      <span class="shots-lbl">${escapeHtml(slide.label)} · Click to expand</span>
                    </button>
                  `
                  )
                  .join('')}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="cs-related x">
        <div class="container reveal">
          <h2 class="cs-related-h">Related work</h2>
          <ul class="cs-rel">
            ${related
              .map(
                (r) => `
                <li>
                  <a href="/work/${escapeAttr(r.slug)}" data-route class="cs-rel-card">
                    <div class="cs-rel-img">${renderCover(r.cover, r.title)}</div>
                    <div class="cs-rel-meta">
                      <div>
                        <div class="cs-rel-t">${escapeHtml(r.title)}</div>
                        <div class="cs-rel-d">${escapeHtml(r.subtitle)}</div>
                      </div>
                      <span class="cs-rel-y">${escapeHtml(r.year)}</span>
                    </div>
                  </a>
                </li>
              `
              )
              .join('')}
          </ul>
        </div>
      </section>

      <a class="cs-next x" href="/work/${escapeAttr(next.slug)}" data-route>
        <span class="container">
          <span class="cs-next-k">Next project · Case ${escapeHtml(next.index)}</span>
          <span class="cs-next-t">${escapeHtml(next.title)}<span class="arr" aria-hidden="true">↗</span></span>
          <span class="cs-next-d">${escapeHtml(next.subtitle)} — ${escapeHtml(next.summary)}</span>
          <span class="cs-next-img">${renderCover(next.cover, next.title)}</span>
        </span>
      </a>
    </article>
  `;

  const mount = (root) => {
    const track = root.querySelector('#carousel-track');
    const prevBtn = root.querySelector('#carousel-prev');
    const nextBtn = root.querySelector('#carousel-next');
    const slides = Array.from(root.querySelectorAll('.shots-slide'));
    const cleanupGlyphs = initGlyphSwapHeadings(root);
    let active = 0;

    const updateCarousel = () => {
      if (!track || !slides.length) return;
      const vp = track.parentElement;
      const stepWidth =
        slides.length > 1
          ? slides[1].offsetLeft - slides[0].offsetLeft
          : slides[0].getBoundingClientRect().width + 20;
      const maxOffset = Math.max(0, track.scrollWidth - (vp ? vp.clientWidth : 0));
      const target = Math.min(maxOffset, active * stepWidth);
      track.style.transform = `translate3d(${-target}px, 0, 0)`;
    };

    const onPrev = () => {
      if (!slides.length) return;
      active = (active - 1 + slides.length) % slides.length;
      updateCarousel();
    };

    const onNext = () => {
      if (!slides.length) return;
      active = (active + 1) % slides.length;
      updateCarousel();
    };

    const onSlideClick = (e) => {
      const slideBtn = e.currentTarget;
      openLightbox(project.slides, Number(slideBtn.dataset.slideIdx || 0), slideBtn);
    };

    prevBtn?.addEventListener('click', onPrev);
    nextBtn?.addEventListener('click', onNext);
    slides.forEach((el) => el.addEventListener('click', onSlideClick));
    window.addEventListener('resize', updateCarousel, { passive: true });

    return () => {
      prevBtn?.removeEventListener('click', onPrev);
      nextBtn?.removeEventListener('click', onNext);
      slides.forEach((el) => el.removeEventListener('click', onSlideClick));
      window.removeEventListener('resize', updateCarousel);
      cleanupGlyphs();
      closeLightbox({ restoreFocus: false });
    };
  };

  return {
    title: `${project.title} — Case Study | saidur.dev`,
    html,
    mount,
  };
};
