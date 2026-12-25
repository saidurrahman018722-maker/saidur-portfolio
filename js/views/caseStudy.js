import { PROJECTS, getProjectBySlug } from '../data/projects.js';
import { glyph, renderGlyphTitle, renderStamp, escapeHtml } from '../components/glyphs.js';
import { renderCover, renderArchVisual } from '../components/visuals.js';
import { openLightbox } from '../components/lightbox.js';

export const renderCaseStudy = (slug) => {
  const project = getProjectBySlug(slug);
  if (!project) {
    return {
      title: 'Project Not Found — saidur.dev',
      html: `
        <section class="page-hero">
          <div class="container">
            ${renderGlyphTitle([{ type: 'text', value: 'NOT FOUND' }], { tag: 'h1', sizeClass: 'disp-xl', instant: true })}
            <p class="hero__lead" style="margin-top:24px">That case study does not exist.</p>
            <a href="/work" data-route class="pill pill--signal">← Back to all work</a>
          </div>
        </section>
      `,
      mount: () => {},
    };
  }

  const idx = PROJECTS.findIndex((p) => p.slug === project.slug);
  const prev = PROJECTS[(idx - 1 + PROJECTS.length) % PROJECTS.length];
  const next = PROJECTS[(idx + 1) % PROJECTS.length];
  const related = (project.related || []).map(getProjectBySlug).filter(Boolean);

  const html = `
    <section style="padding-bottom:clamp(40px,5vw,72px)">
      <div class="container">
        <!-- Case Top Bar -->
        <div class="case-topbar">
          <a href="/work" data-route class="pill pill--outline pill--sm">${glyph('arrowLeft')} All work</a>
          <span class="case-counter">CASE ${escapeHtml(project.index)} / ${String(PROJECTS.length).padStart(2, '0')}</span>
          <div class="case-nav-pills">
            <a href="/work/${escapeHtml(prev.slug)}" data-route class="pill pill--outline pill--sm">← ${escapeHtml(prev.title)}</a>
            <a href="/work/${escapeHtml(next.slug)}" data-route class="pill pill--outline pill--sm">${escapeHtml(next.title)} →</a>
          </div>
        </div>

        <!-- Case Meta Row -->
        <div class="case-meta-row">
          <div class="case-meta-row__label">
            ${escapeHtml(project.title)}<span>${escapeHtml(project.subtitle)}</span>
          </div>
          <div class="case-pills">
            <span class="status-pill">${project.live ? '<span class="status-dot"></span>' : ''}${escapeHtml(project.status)}</span>
            <span class="pill pill--tag">${escapeHtml(project.year)}</span>
            <span class="pill pill--tag">${escapeHtml(project.industry)}</span>
          </div>
        </div>

        <!-- Giant Glyph-Substituted H1 -->
        ${renderGlyphTitle(project.glyphTitle, { tag: 'h1', sizeClass: 'disp-xl', instant: true })}

        <!-- Summary + Rotating Action Stamp -->
        <div class="case-summary-split">
          <p class="case-summary">${escapeHtml(project.summary)}</p>
          ${renderStamp(
            project.liveUrl ? 'VISIT LIVE DEMO ↗ OPEN APP ↗ ' : 'VIEW SOURCE CODE ↗ GITHUB ↗ ',
            {
              id: `case-stamp-${project.slug}`,
              href: project.liveUrl || project.repoUrl,
              icon: 'arrowNe',
              label: project.liveUrl ? `Visit live demo for ${project.title}` : `View ${project.title} source code on GitHub`,
            }
          )}
        </div>

        <!-- Structured Info Metadata Grid -->
        <div class="case-info-grid">
          <div>
            <div class="case-info__k">Context</div>
            <div class="case-info__v">${escapeHtml(project.clientOrContext)}</div>
          </div>
          <div>
            <div class="case-info__k">Role</div>
            <div class="case-info__v">${escapeHtml(project.role)}</div>
          </div>
          <div>
            <div class="case-info__k">When</div>
            <div class="case-info__v">${escapeHtml(project.year)}</div>
          </div>
          <div>
            <div class="case-info__k">Industry</div>
            <div class="case-info__v">${escapeHtml(project.industry)}</div>
          </div>
          <div>
            <div class="case-info__k">Links</div>
            <div class="case-info__links">
              ${project.liveUrl ? `<a href="${escapeHtml(project.liveUrl)}" target="_blank" rel="noopener noreferrer">Live App ↗</a>` : ''}
              <a href="${escapeHtml(project.repoUrl)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
            </div>
          </div>
        </div>

        <!-- Hero Visual Showcase -->
        <figure class="case-hero-figure">
          ${renderCover(project.cover, project.title)}
        </figure>
      </div>
    </section>

    <!-- 01 / Problem -->
    <section class="sec sec--tight x">
      <div class="container reveal">
        <div class="case-section-num">01 / Problem</div>
        <p class="case-problem">
          <span class="glyph-inline glyph-inline--text" style="color:var(--signal)">${glyph('starburst')}</span>
          ${escapeHtml(project.problem)}
        </p>
      </div>
    </section>

    <!-- 02 / Solution (Sticky Intro + 6 Alternating Dark/Lime Cards) -->
    <section class="sec x">
      <div class="container">
        <div class="case-solution-grid">
          <div class="case-solution-sticky reveal">
            <div class="case-section-num">02 / Solution</div>
            ${renderGlyphTitle([{ type: 'text', value: 'HOW I SOLVED IT' }], { tag: 'h2', sizeClass: 'disp-md' })}
            <p>${escapeHtml(project.solutionIntro)}</p>
          </div>
          <div class="solution-cards reveal">
            ${project.solutions
              .map(
                (card) => `
                <article class="solution-card ${card.accent ? 'solution-card--lime' : ''}">
                  <div class="solution-card__head">
                    <span class="solution-card__num">${escapeHtml(card.num)}</span>
                    <span class="solution-card__glyph">${glyph(card.glyph)}</span>
                  </div>
                  <div>
                    <h3 class="solution-card__title">${escapeHtml(card.title)}</h3>
                    <p class="solution-card__body">${escapeHtml(card.body)}</p>
                  </div>
                </article>
              `
              )
              .join('')}
          </div>
        </div>
      </div>
    </section>

    <!-- 03 / Tech & Tools -->
    <section class="sec sec--tight x">
      <div class="container reveal">
        <div class="case-section-num">03 / Tech &amp; tools</div>
        <h2 class="disp disp-md">Built with</h2>
        <div class="tech-badges-row">
          ${project.tech.map((t) => `<span class="tech-badge"><span class="tech-badge__dot"></span>${escapeHtml(t)}</span>`).join('')}
        </div>
      </div>
    </section>

    <!-- 04 / Interactive Screenshot Carousel + Lightbox -->
    <section class="sec x">
      <div class="container">
        <div class="carousel-head reveal">
          <div>
            <div class="case-section-num">04 / Architecture &amp; Screens</div>
            <h2 class="disp disp-md">The work</h2>
          </div>
          <div class="carousel-controls">
            <button id="carousel-prev" class="circle-btn" type="button" aria-label="Previous slide">${glyph('arrowLeft')}</button>
            <button id="carousel-next" class="circle-btn" type="button" aria-label="Next slide">${glyph('arrowRight')}</button>
          </div>
        </div>

        <div class="carousel-viewport">
          <div class="carousel-track" id="carousel-track">
            ${project.slides
              .map(
                (slide, i) => `
                <button type="button" class="carousel-slide" data-slide-idx="${i}" aria-label="Open slide in full screen: ${escapeHtml(slide.label)}">
                  ${
                    slide.type === 'image'
                      ? `<img src="${escapeHtml(slide.src)}" alt="${escapeHtml(slide.alt || slide.label)}" />`
                      : renderArchVisual(slide.variant)
                  }
                  <span class="carousel-slide__label">${escapeHtml(slide.label)} · Click to expand</span>
                </button>
              `
              )
              .join('')}
          </div>
        </div>

        <!-- Related Work -->
        <div style="margin-top:clamp(56px,7vw,92px)" class="reveal">
          <div class="case-section-num">Related work</div>
          <div class="related-grid">
            ${related
              .map(
                (r) => `
                <a href="/work/${escapeHtml(r.slug)}" data-route class="work-card">
                  <div class="work-card__media">${renderCover(r.cover, r.title)}</div>
                  <div class="work-card__caption">
                    <div>
                      <div class="work-card__title">${escapeHtml(r.title)}</div>
                      <div class="work-card__sub">${escapeHtml(r.subtitle)}</div>
                    </div>
                    <span style="color:var(--signal);width:18px;height:18px;display:inline-flex">${glyph('arrowNe')}</span>
                  </div>
                </a>
              `
              )
              .join('')}
          </div>
        </div>

        <!-- Next Project Full-Width Lime Banner -->
        <a href="/work/${escapeHtml(next.slug)}" data-route class="next-banner">
          <div>
            <div class="next-banner__k">Next project · Case ${escapeHtml(next.index)}</div>
            <div class="next-banner__title">${escapeHtml(next.title)}</div>
          </div>
          <span class="next-banner__arrow">${glyph('arrowRight')}</span>
        </a>
      </div>
    </section>
  `;

  const mount = (root) => {
    const track = root.querySelector('#carousel-track');
    const slides = Array.from(root.querySelectorAll('.carousel-slide'));
    let active = 0;

    const updateCarousel = () => {
      if (!track || !slides.length) return;
      const slideWidth = slides[0].getBoundingClientRect().width + 20;
      const maxOffset = Math.max(0, (slides.length - 1) * slideWidth);
      const target = Math.min(maxOffset, active * slideWidth);
      track.style.transform = `translate3d(${-target}px, 0, 0)`;
    };

    root.querySelector('#carousel-prev')?.addEventListener('click', () => {
      active = (active - 1 + slides.length) % slides.length;
      updateCarousel();
    });

    root.querySelector('#carousel-next')?.addEventListener('click', () => {
      active = (active + 1) % slides.length;
      updateCarousel();
    });

    slides.forEach((el) => {
      el.addEventListener('click', () => {
        openLightbox(project.slides, Number(el.dataset.slideIdx || 0));
      });
    });

    window.addEventListener('resize', updateCarousel);
    return () => window.removeEventListener('resize', updateCarousel);
  };

  return {
    title: `${project.title} — Case Study | saidur.dev`,
    html,
    mount,
  };
};
