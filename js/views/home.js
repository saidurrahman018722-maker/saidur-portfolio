import { PROFILE } from '../data/profile.js';
import { CAPABILITIES } from '../data/capabilities.js';
import { PROJECTS, PROJECT_CATEGORIES, countProjectsByCategory } from '../data/projects.js';
import { LABS } from '../data/labs.js';
import { glyph, renderHeroGlyph, renderGlyphInline, renderGlyphTitle, renderStamp, escapeHtml } from '../components/glyphs.js';
import { renderCover, renderLabPreview } from '../components/visuals.js';

const scrambleYear = (el, targetYear) => {
  const digits = '0123456789';
  let frame = 0;
  clearInterval(el._scrambleTimer);
  el._scrambleTimer = setInterval(() => {
    frame += 1;
    if (frame > 8) {
      clearInterval(el._scrambleTimer);
      el.textContent = targetYear;
      return;
    }
    el.textContent = targetYear
      .split('')
      .map((ch, i) => (frame > i * 2 ? ch : digits[Math.floor(Math.random() * 10)]))
      .join('');
  }, 32);
};

const renderProjectRows = (list) =>
  list
    .map(
      (p) => `
      <a href="/work/${escapeHtml(p.slug)}" data-route class="project-row" data-year="${escapeHtml(p.year)}">
        <span class="project-row__title-wrap">
          <span class="project-row__title">${escapeHtml(p.title)}</span>
          ${p.live ? '<span class="project-row__live-dot" title="Live in production"></span>' : ''}
        </span>
        <span class="project-row__sub">${escapeHtml(p.subtitle)}</span>
        <span class="project-row__year">${escapeHtml(p.year)}</span>
        <span class="project-row__arrow" aria-hidden="true">${glyph('arrowNe')}</span>
      </a>
    `
    )
    .join('');

const renderMarqueeCard = (p) => `
  <a href="/work/${escapeHtml(p.slug)}" data-route class="marquee-card" aria-label="View case study: ${escapeHtml(p.title)}">
    ${renderCover(p.cover, p.title)}
    <div class="marquee-card__overlay">
      <span class="marquee-card__name">${escapeHtml(p.title)}</span>
      <span class="marquee-card__tag">${p.live ? '● Live' : escapeHtml(p.year)} ↗</span>
    </div>
  </a>
`;

export const renderHome = () => {
  const rowOne = [...PROJECTS.slice(0, 5), ...PROJECTS.slice(0, 5)];
  const rowTwo = [...PROJECTS.slice(5, 10), ...PROJECTS.slice(5, 10)];
  const firstCap = CAPABILITIES[0];
  const repeatedDomains = [...PROFILE.domains, ...PROFILE.domains];
  const repeatedSkills = [...PROFILE.skillsStrip, ...PROFILE.skillsStrip];

  const repeatedWaveMarkup = escapeHtml(PROFILE.waveText.repeat(3)).replaceAll(
    '✳',
    '<tspan class="wave-seps" fill="var(--signal)">✳</tspan>'
  );

  const html = `
    <!-- 1. Hero -->
    <section class="hero">
      <div class="container">
        <p class="intro">
          <b>${escapeHtml(PROFILE.name)}</b>
          <span class="muted">${escapeHtml(PROFILE.role)}</span>
        </p>
        <div class="hero-main">
          <div class="hero-copy">
            <h1 class="disp">
              <span class="hero-line">Real systems. ${renderHeroGlyph('sqcirc')}</span>
              <span class="hero-line ind">Real products. ${renderHeroGlyph('burst', { spin: true })}</span>
              <span class="hero-line">A real <span class="rot" aria-hidden="true"><span class="rot-w">builder</span></span><span class="sr-only">builder, engineer, architect and developer</span><span class="sig">.</span> ${renderHeroGlyph('clover')}</span>
            </h1>
            <p class="say">
              Building real-time messaging platforms ${renderHeroGlyph('cross', { spin: true })}, distributed Kafka services ${renderHeroGlyph('orbit', { spin: true })}, fintech APIs &amp; computer vision apps ${renderHeroGlyph('tri', { spin: true })}.
            </p>
            <div class="links">
              <a href="#work" class="pill pill-lg pill-solid">
                <span>View selected work</span>
                <span class="pill__arrow" aria-hidden="true">${glyph('arrowNe')}</span>
              </a>
              <a href="/inquire" data-route class="pill pill-lg pill-line">Tell me about your project or role</a>
            </div>
            <div class="hero-cast">
              <a href="/about" data-route class="cast-bubble hc-tip">
                <span>About Saidur</span>
                <span aria-hidden="true" style="width:15px;height:15px;display:inline-flex">${glyph('arrowNe')}</span>
              </a>
              <img class="hero-cast__img" src="/assets/hero_character.png" alt="3D illustration of Saidur Rahman building systems with a floating laptop" />
            </div>
          </div>
          <div class="hero-figure">
            <div class="hero-figure__art">
              <img class="hero-figure__img" src="/assets/hero_character.png" alt="3D illustration of Saidur Rahman building systems with a floating laptop" />
            </div>
            ${renderStamp('AVAILABLE FOR WORK ✳ BANGLADESH GMT+6 ✳ ', {
              id: 'hero-stamp-path',
              href: '/inquire',
              icon: 'arrowNe',
              label: 'Start a conversation with Saidur',
              variant: 'ring',
              fullRing: true,
            })}
          </div>
        </div>
      </div>
    </section>

    <!-- 2. Curved Wave Ribbon Ticker -->
    <section class="wave x" aria-label="Core engineering disciplines">
      <svg viewBox="0 0 1440 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <path id="wave-ribbon-path" d="M -260 110 Q 100 35 460 110 T 1180 110 T 1900 110 T 2620 110" />
        </defs>
        <path class="wave-guide" d="M -260 110 Q 100 35 460 110 T 1180 110 T 1900 110 T 2620 110" />
        <text>
          <textPath id="wave-textpath" href="#wave-ribbon-path" startOffset="0%">
            ${repeatedWaveMarkup}
          </textPath>
        </text>
      </svg>
    </section>

    <!-- 3. Scroll-Pinned Kinetic Statement (Ink <-> Lime Inversion) -->
    <section id="statement" class="statement x" data-theme="ink">
      <div class="statement__sticky">
        <div class="voxel-prop voxel-prop--terminal" data-parallax="0.16">${glyph('voxelTerminal')}</div>
        <div class="voxel-prop voxel-prop--bolt" data-parallax="-0.22">${glyph('voxelBolt')}</div>
        <div class="voxel-prop voxel-prop--brackets" data-parallax="0.12">${glyph('voxelBrackets')}</div>
        <div class="statement__inner">
          <div class="statement__kicker">
            <span class="status-dot" style="background:var(--kacc)"></span>
            Engineering Philosophy
          </div>
          <p class="statement__text" id="statement-words">
            <span class="statement__word">I</span>
            <span class="statement__word">build</span>
            <span class="statement__word">what</span>
            <span class="statement__word">I</span>
            <span class="statement__word">notice,</span>
            <span class="statement__glyph">${glyph('starburst')}</span>
            <span class="statement__word">architect</span>
            <span class="statement__word">systems</span>
            <span class="statement__word">that</span>
            <span class="statement__word">scale,</span>
            <span class="statement__word">and</span>
            <span class="statement__word">ship</span>
            <span class="statement__word">work</span>
            <span class="statement__word">that</span>
            <span class="statement__word">holds</span>
            <span class="statement__word">up</span>
            <span class="statement__word">in</span>
            <span class="statement__word">production.</span>
          </p>
          <div class="statement__progress" aria-hidden="true">
            <div class="statement__progress-fill" id="statement-fill"></div>
          </div>
        </div>
      </div>
    </section>

    <!-- 4. About Editorial Section -->
    <section id="about" class="sec x">
      <div class="container">
        <div class="reveal">
          ${renderGlyphTitle(
            [
              { type: 'text', value: 'D' },
              { type: 'glyph', name: 'circleSquare' },
              { type: 'text', value: 'SIGN FIRST, THEN CODE' },
            ],
            { tag: 'h2', sizeClass: 'disp-lg' }
          )}
        </div>
        <div class="about-editorial__grid reveal">
          <div class="about-editorial__side">
            <span>// ABOUT SAIDUR</span>
            <span>${escapeHtml(PROFILE.location)}</span>
            <a href="/about" data-route style="color:var(--signal);text-decoration:underline;text-underline-offset:4px;margin-top:6px">Read full story →</a>
          </div>
          <div class="about-editorial__copy">
            ${PROFILE.bioParagraphs
              .map(
                (p) =>
                  `<p>${renderGlyphInline(p.glyph, 'glyph-inline--text')} ${escapeHtml(p.text)}</p>`
              )
              .join('')}
          </div>
        </div>
      </div>
    </section>

    <!-- 5. Milestone Section -->
    <section class="sec sec--tight x">
      <div class="container">
        <div class="milestone__grid reveal">
          <div>
            ${renderGlyphTitle(
              [
                { type: 'text', value: '10+ BU' },
                { type: 'glyph', name: 'cross' },
                { type: 'text', value: 'LDS. AI TO KAFKA.' },
              ],
              { tag: 'h2', sizeClass: 'disp-lg' }
            )}
            <p class="milestone__sub">
              Across real-time messaging, fraud detection, distributed event brokers, banking ledgers, e-commerce APIs, and computer vision products deployed live to the web.
            </p>
          </div>
          <div class="milestone__visual">
            <div class="milestone__badge-grid">
              ${PROFILE.stats
                .map(
                  (s) => `
                  <div class="stat-tile ${s.accent ? 'stat-tile--lime' : ''}">
                    <div class="stat-tile__num">${escapeHtml(s.num)}</div>
                    <div class="stat-tile__label">${escapeHtml(s.label)}</div>
                  </div>
                `
                )
                .join('')}
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 6. Domains Marquee Band -->
    <section class="sec sec--tight x domains-band">
      <div class="container domains-band__head">
        <span class="eyebrow">Systems &amp; domains I build across</span>
        <span class="status-pill"><span class="status-dot"></span>${PROJECTS.length} public repositories · 2 live AI web apps</span>
      </div>
      <div class="marquee" style="--speed:34s">
        <div class="marquee__track">
          ${repeatedDomains.map((d) => `<span class="domain-chip">${escapeHtml(d)}</span>`).join('')}
        </div>
      </div>
    </section>

    <!-- 7. Interactive Capabilities Bento -->
    <section id="capabilities" class="sec x">
      <div class="container">
        <div class="cap-head reveal">
          ${renderGlyphTitle(
            [
              { type: 'text', value: 'WHAT I ' },
              { type: 'glyph', name: 'clover' },
              { type: 'text', value: 'UILD' },
            ],
            { tag: 'h2', sizeClass: 'disp-lg' }
          )}
          <a href="/capabilities" data-route class="pill pill--outline pill--sm">All capabilities ${glyph('arrowRight')}</a>
        </div>

        <div class="cap-bento reveal">
          <div class="cap-grid" role="tablist" aria-label="Engineering capabilities">
            ${CAPABILITIES.map(
              (c, i) => `
              <button
                type="button"
                role="tab"
                aria-selected="${i === 0 ? 'true' : 'false'}"
                data-cap-id="${escapeHtml(c.id)}"
                class="cap-tile ${i === 0 ? 'is-active' : ''}"
              >
                <span class="cap-tile__icon">${glyph(c.icon)}</span>
                <span class="cap-tile__title">${escapeHtml(c.shortTitle).replaceAll('\n', '<br />')}</span>
              </button>
            `
            ).join('')}
          </div>

          <div class="cap-detail" role="tabpanel" id="cap-detail-panel">
            <div class="cap-detail__body" id="cap-detail-body">
              <div class="cap-detail__badge" id="cap-detail-icon">${glyph(firstCap.icon)}</div>
              <h3 class="cap-detail__title" id="cap-detail-title">${escapeHtml(firstCap.title)}</h3>
              <p class="cap-detail__desc" id="cap-detail-desc">${escapeHtml(firstCap.description)}</p>
              <div class="cap-detail__tools" id="cap-detail-tools">
                ${firstCap.tools.map((t) => `<span class="cap-detail__tool">${escapeHtml(t)}</span>`).join('')}
              </div>
            </div>
            <div class="cap-detail__art">
              <img src="/assets/capability_builder.png" alt="3D illustration of Saidur assembling modular UI blocks and neural nodes" />
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 8. Full-Bleed Inverted Acid-Lime Skills Marquee -->
    <section class="skills-strip x" aria-label="Tools and technologies">
      <div class="marquee marquee--bleed" style="--speed:28s">
        <div class="marquee__track">
          ${repeatedSkills
            .map(
              (skill) => `
              <span class="skills-strip__item">
                <span>${escapeHtml(skill)}</span>
                <span class="skills-strip__sep">${glyph('diamond')}</span>
              </span>
            `
            )
            .join('')}
        </div>
      </div>
    </section>

    <!-- 9. Works Showcase (Dual-Row Marquee + Filters + Index List) -->
    <section id="work" class="sec x">
      <div class="container">
        <div class="works-head reveal">
          ${renderGlyphTitle(
            [
              { type: 'text', value: 'MY W' },
              { type: 'glyph', name: 'spark' },
              { type: 'text', value: 'RKS' },
            ],
            { tag: 'h2', sizeClass: 'disp-lg' }
          )}
          <span class="eyebrow">${PROJECTS.length} documented builds · click any row for full case study</span>
        </div>
      </div>

      <div class="works-marquees">
        <div class="marquee" aria-label="Projects row one" style="--speed:44s">
          <div class="marquee__track">
            ${rowOne.map(renderMarqueeCard).join('')}
          </div>
        </div>
        <div class="marquee" aria-label="Projects row two" style="--speed:48s">
          <div class="marquee__track marquee__track--reverse">
            ${rowTwo.map(renderMarqueeCard).join('')}
          </div>
        </div>
      </div>

      <div class="container">
        <div class="works-filter-bar">
          <div class="filter-group" id="home-filter-group" role="group" aria-label="Filter projects">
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
        </div>

        <div id="home-project-list" class="project-list">
          ${renderProjectRows(PROJECTS)}
        </div>

        <div class="works-bottom">
          <a href="/work" data-route class="pill pill--light">See every project ${glyph('arrowRight')}</a>
          <span class="legend"><span class="status-dot"></span>Live in production</span>
        </div>
      </div>
    </section>

    <!-- 10. Labs (Open-Source Blueprints) -->
    <section id="labs" class="sec x">
      <div class="container">
        <div class="labs-head reveal">
          ${renderGlyphTitle(
            [
              { type: 'text', value: 'L' },
              { type: 'glyph', name: 'clover' },
              { type: 'text', value: 'BS.' },
            ],
            { tag: 'h2', sizeClass: 'disp-lg' }
          )}
          <p class="labs-lead">
            Open-source blueprints and sandboxes where architecture ideas become working code. Free to fork and explore.
          </p>
        </div>

        <div class="labs-grid reveal">
          ${LABS.map(
            (lab) => `
            <article class="lab-card">
              ${renderLabPreview(lab)}
              <div class="lab-card__body">
                <div class="lab-card__eyebrow">${escapeHtml(lab.eyebrow)}</div>
                <h3 class="lab-card__title">${escapeHtml(lab.title)}</h3>
                <p class="lab-card__desc">${escapeHtml(lab.description)}</p>
                <div class="lab-card__tags">
                  ${lab.tags.map((t) => `<span class="pill pill--tag">${escapeHtml(t)}</span>`).join('')}
                </div>
                <div class="lab-card__actions">
                  <a href="/labs/${escapeHtml(lab.slug)}" data-route class="pill pill--signal pill--sm">Read the lab ${glyph('arrowRight')}</a>
                  <a href="${escapeHtml(lab.repoUrl)}" target="_blank" rel="noopener noreferrer" class="pill pill--outline pill--sm">GitHub ↗</a>
                </div>
              </div>
            </article>
          `
          ).join('')}
        </div>

        <div class="labs-footer">
          <a href="/labs" data-route class="pill pill--outline">Explore Labs ${glyph('arrowRight')}</a>
        </div>
      </div>
    </section>
  `;

  const mount = (root) => {
    const cleanups = [];

    // 0. Hero rotating word (.rot) with width lock to eliminate horizontal jitter
    const rotEl = root.querySelector('.rot');
    const rotWordEl = root.querySelector('.rot-w');
    if (rotEl && rotWordEl && !reduceMotion) {
      const words = ['builder', 'engineer', 'architect', 'developer'];
      let wordIdx = 0;
      let alive = true;
      let innerTimer = 0;

      const measureWordWidth = (text) => {
        const probe = document.createElement('span');
        probe.className = 'rot-w';
        probe.style.position = 'absolute';
        probe.style.visibility = 'hidden';
        probe.style.pointerEvents = 'none';
        probe.style.left = '-9999px';
        probe.textContent = text;
        rotEl.parentNode.appendChild(probe);
        const w = probe.getBoundingClientRect().width;
        probe.remove();
        return `${w.toFixed(2)}px`;
      };

      const syncRotWidth = () => {
        if (!alive) return;
        rotEl.style.width = measureWordWidth(words[wordIdx]);
      };

      syncRotWidth();
      document.fonts?.ready?.then(syncRotWidth);

      const swapTimer = setInterval(() => {
        wordIdx = (wordIdx + 1) % words.length;
        const nextWord = words[wordIdx];
        rotEl.style.width = measureWordWidth(nextWord);
        rotWordEl.classList.add('is-out');

        clearTimeout(innerTimer);
        innerTimer = setTimeout(() => {
          if (!alive) return;
          rotWordEl.classList.remove('is-out');
          rotWordEl.classList.add('is-in');
          rotWordEl.textContent = nextWord;
          void rotWordEl.offsetWidth;
          rotWordEl.classList.remove('is-in');
        }, 200);
      }, 2600);

      window.addEventListener('resize', syncRotWidth);
      cleanups.push(() => {
        alive = false;
        clearInterval(swapTimer);
        clearTimeout(innerTimer);
        window.removeEventListener('resize', syncRotWidth);
      });
    }

    // 1. Curved wave ticker animation
    const wavePath = root.querySelector('#wave-textpath');
    if (wavePath && !reduceMotion) {
      let offset = 0;
      let rafId = 0;
      const tick = () => {
        offset -= 0.045;
        if (offset < -38) offset = 0;
        wavePath.setAttribute('startOffset', `${offset}%`);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      cleanups.push(() => cancelAnimationFrame(rafId));
    }

    // 2. Scroll-pinned kinetic statement (ink <-> lime inversion + word lighting + parallax)
    const statement = root.querySelector('#statement');
    const words = Array.from(root.querySelectorAll('.statement__word'));
    const fill = root.querySelector('#statement-fill');
    const props = Array.from(root.querySelectorAll('[data-parallax]'));

    const updateStatement = () => {
      if (!statement) return;
      const rect = statement.getBoundingClientRect();
      const total = Math.max(1, statement.offsetHeight - window.innerHeight);
      const progress = Math.max(0, Math.min(1, -rect.top / total));

      // Flip from ink -> acid-lime between 32% and 78% scroll progress
      const theme = progress >= 0.30 && progress <= 0.80 ? 'lime' : 'ink';
      statement.dataset.theme = theme;

      const litCount = Math.max(2, Math.round(progress * (words.length + 2)));
      words.forEach((w, idx) => {
        w.classList.toggle('is-lit', idx < litCount);
      });

      if (fill) fill.style.transform = `scaleX(${progress.toFixed(3)})`;

      props.forEach((el) => {
        const factor = Number(el.dataset.parallax || 0);
        const shift = (progress - 0.5) * 260 * factor;
        el.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0) rotate(${(shift * 0.06).toFixed(1)}deg)`;
      });
    };

    updateStatement();
    window.addEventListener('scroll', updateStatement, { passive: true });
    cleanups.push(() => window.removeEventListener('scroll', updateStatement));

    // 3. Interactive Capabilities Bento switcher
    const capButtons = Array.from(root.querySelectorAll('.cap-tile'));
    const capBody = root.querySelector('#cap-detail-body');
    const capIcon = root.querySelector('#cap-detail-icon');
    const capTitle = root.querySelector('#cap-detail-title');
    const capDesc = root.querySelector('#cap-detail-desc');
    const capTools = root.querySelector('#cap-detail-tools');

    capButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const cap = CAPABILITIES.find((c) => c.id === btn.dataset.capId);
        if (!cap || btn.classList.contains('is-active')) return;

        capButtons.forEach((b) => {
          b.classList.remove('is-active');
          b.setAttribute('aria-selected', 'false');
        });
        btn.classList.add('is-active');
        btn.setAttribute('aria-selected', 'true');

        capBody?.classList.add('is-swapping');
        setTimeout(() => {
          if (capIcon) capIcon.innerHTML = glyph(cap.icon);
          if (capTitle) capTitle.textContent = cap.title;
          if (capDesc) capDesc.textContent = cap.description;
          if (capTools) {
            capTools.innerHTML = cap.tools
              .map((t) => `<span class="cap-detail__tool">${escapeHtml(t)}</span>`)
              .join('');
          }
          capBody?.classList.remove('is-swapping');
        }, 140);
      });
    });

    // 4. Works category filter + year scramble micro-interaction
    const filterGroup = root.querySelector('#home-filter-group');
    const projectList = root.querySelector('#home-project-list');

    const bindRowScramble = () => {
      projectList?.querySelectorAll('.project-row').forEach((row) => {
        row.addEventListener('mouseenter', () => {
          const yearEl = row.querySelector('.project-row__year');
          if (yearEl) scrambleYear(yearEl, row.dataset.year || '2026');
        });
      });
    };
    bindRowScramble();

    filterGroup?.addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-pill');
      if (!btn || !projectList) return;
      const category = btn.dataset.filter || 'All';

      filterGroup.querySelectorAll('.filter-pill').forEach((b) => {
        const isActive = b === btn;
        b.classList.toggle('is-active', isActive);
        b.setAttribute('aria-pressed', String(isActive));
      });

      const filtered = category === 'All'
        ? PROJECTS
        : PROJECTS.filter((p) => p.categories.includes(category));

      projectList.innerHTML = renderProjectRows(filtered);
      bindRowScramble();
    });

    return () => {
      cleanups.forEach((fn) => fn());
    };
  };

  return {
    title: 'saidur.dev — Saidur Rahman | Full-Stack & AI Systems Engineer',
    html,
    mount,
  };
};
