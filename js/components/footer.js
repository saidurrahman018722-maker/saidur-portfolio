import { PROFILE } from '../data/profile.js';
import { glyph, renderEmoGlyph, escapeHtml } from './glyphs.js';
import { scrollToTarget } from '../lib/smoothScroll.js';

const FOOTER_GREETINGS = [
  'Hi there!',
  'What are we building?',
  'Kafka topics stay clean!',
  'Shipping APIs & AI apps!',
  "Let's talk architecture!",
];

const SHAPE_CLASSES = ['s0', 's1', 's2', 's3'];

let activeFooterCleanup = null;

const renderHeadingWord = (word) =>
  `<span class="gw">${[...word].map((ch) => `<span class="g">${escapeHtml(ch)}</span>`).join('')}</span>`;

export const showToast = (message) => {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.classList.remove('is-visible');
  }, 2400);
};

export const mountFooter = () => {
  const footer = document.getElementById('site-footer');
  if (!footer) return;

  if (typeof activeFooterCleanup === 'function') {
    activeFooterCleanup();
    activeFooterCleanup = null;
  }

  footer.classList.add('footer', 'inq', 'x');

  const emailTld = String(PROFILE.emailTld || '').replace(/^\./, '');

  footer.innerHTML = `
    <div id="inquire" class="container inq-wrap">
      <h2 class="inq-h" id="inq-h" aria-label="Let's talk">
        <span id="inq-hw" class="inq-hw" aria-hidden="true">${renderHeadingWord("let's")}${renderHeadingWord('talk')}<span class="inq-shapes"><span class="g sw s0"></span><span class="g sw s1"></span><span class="g sw s2"></span><span class="g sw s3"></span></span></span>
      </h2>

      <a class="big-mail" id="email" href="mailto:${escapeHtml(PROFILE.email)}" aria-label="Email ${escapeHtml(PROFILE.email)}">
        <span class="bm-l">${escapeHtml(PROFILE.emailUser)}<span class="bm-at">@</span><svg class="bm-u" viewBox="0 0 200 18" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M2 12 Q 100 2 198 11" /></svg></span>
        <br />
        <span class="bm-l">${escapeHtml(PROFILE.emailDomain)}<span class="bm-dot">.</span><span class="bm-tld">${escapeHtml(emailTld)}</span><svg class="bm-u" viewBox="0 0 200 18" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M2 11 Q 100 16 198 8" /></svg></span>
      </a>

      <div class="inq-row2">
        <div class="open">
          <p class="open-h">I'm open to</p>
          <div class="open-pills">
            ${PROFILE.openTo.map((item) => `<span class="pill pill-line">${escapeHtml(item)}</span>`).join('')}
          </div>
        </div>

        <div class="acts">
          <button id="copy-email-btn" class="pill pill-lg pill--signal" type="button">Copy email</button>
          <a href="/inquire" data-route class="pill pill-lg pill-line">Send project details →</a>
        </div>

        <div class="socials">
          <a href="${escapeHtml(PROFILE.githubUrl)}" target="_blank" rel="noopener noreferrer" class="soc soc-lg" aria-label="GitHub">
            ${glyph('github')}
          </a>
          <a href="mailto:${escapeHtml(PROFILE.email)}" class="soc soc-lg" aria-label="Email">
            ${glyph('mail')}
          </a>
          <a href="/work" data-route class="soc soc-lg" aria-label="Browse all projects">
            ${glyph('code')}
          </a>
          <a href="/labs" data-route class="soc soc-lg" aria-label="Explore Labs">
            ${glyph('terminal')}
          </a>
        </div>
      </div>

      <figure class="inq-figure" id="footer-figure">
        <button type="button" class="rig-btn" id="footer-rig-btn" aria-label="Say hi to Saidur">
          <div class="rig" role="img" aria-label="Saidur Rahman waving hello">
            <img class="rig-body" src="/assets/footer_wave.png" alt="" decoding="async" />
            <img class="rig-arm" src="/assets/footer_wave.png" alt="" decoding="async" />
          </div>
        </button>
        <button
          type="button"
          class="inq-hi"
          id="footer-hi-btn"
          aria-label="Greeting from Saidur, click to cycle"
        >
          <span class="inq-hi-t" aria-live="polite">${escapeHtml(FOOTER_GREETINGS[0])}</span>${renderEmoGlyph('spark')}
        </button>
      </figure>

      <div class="foot muted">
        <span>© ${escapeHtml(PROFILE.year)} SAIDUR.DEV</span>
        <span>${escapeHtml(PROFILE.location)}</span>
        <span>${escapeHtml(PROFILE.replyTime)}</span>
        <span class="foot-top">
          <button id="back-to-top-btn" class="footer__top-btn" type="button">Back to top ↑</button>
        </span>
      </div>
    </div>
  `;

  const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const emailEl = footer.querySelector('#email');
  const hwEl = footer.querySelector('#inq-hw');
  const figureEl = footer.querySelector('#footer-figure');
  const rigBtn = footer.querySelector('#footer-rig-btn');
  const hiBtn = footer.querySelector('#footer-hi-btn');
  const hiTextEl = footer.querySelector('.inq-hi-t');
  const copyBtn = footer.querySelector('#copy-email-btn');
  const backToTopBtn = footer.querySelector('#back-to-top-btn');

  let emailObserver = null;
  let swapInterval = 0;
  let swapRestoreTimer = 0;
  let activeSwappedEl = null;
  let waveTimer = 0;
  let popTimer = 0;
  let copyTimer = 0;
  let greetingIdx = 0;

  // 1. Email underline draw-in on viewport intersection
  if (emailEl) {
    if (reduceMotionQuery.matches || !('IntersectionObserver' in window)) {
      emailEl.classList.add('in');
    } else {
      emailObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            emailEl.classList.add('in');
            emailObserver?.disconnect();
            emailObserver = null;
          });
        },
        { threshold: 0.2 }
      );
      emailObserver.observe(emailEl);
    }
  }

  // 2. Gentle periodic single-letter geometric shape swap in "let's talk"
  const clearSwappedLetter = () => {
    if (activeSwappedEl) {
      activeSwappedEl.classList.remove('sw', ...SHAPE_CLASSES);
      activeSwappedEl = null;
    }
  };

  if (hwEl && !reduceMotionQuery.matches) {
    const letterNodes = Array.from(hwEl.querySelectorAll('.gw .g')).filter((el) =>
      /[a-z0-9]/i.test(el.textContent || '')
    );

    if (letterNodes.length) {
      swapInterval = setInterval(() => {
        if (document.hidden || !hwEl.isConnected || activeSwappedEl) return;
        const target = letterNodes[Math.floor(Math.random() * letterNodes.length)];
        const shapeCls = SHAPE_CLASSES[Math.floor(Math.random() * SHAPE_CLASSES.length)];
        activeSwappedEl = target;
        target.classList.add('sw', shapeCls);

        clearTimeout(swapRestoreTimer);
        swapRestoreTimer = setTimeout(() => {
          clearSwappedLetter();
        }, 580);
      }, 1600);
    }
  }

  // 3. Rig & speech pill greeting cycle + wave boost
  const triggerGreeting = () => {
    greetingIdx = (greetingIdx + 1) % FOOTER_GREETINGS.length;
    if (hiTextEl) {
      hiTextEl.textContent = FOOTER_GREETINGS[greetingIdx];
    }

    if (hiBtn) {
      hiBtn.classList.remove('pop');
      void hiBtn.offsetWidth;
      hiBtn.classList.add('pop');
      clearTimeout(popTimer);
      popTimer = setTimeout(() => {
        hiBtn.classList.remove('pop');
      }, 420);
    }

    if (figureEl) {
      figureEl.classList.add('is-waving');
      clearTimeout(waveTimer);
      waveTimer = setTimeout(() => {
        figureEl.classList.remove('is-waving');
      }, 1400);
    }
  };

  rigBtn?.addEventListener('click', triggerGreeting);
  hiBtn?.addEventListener('click', triggerGreeting);

  // 4. Copy email button with inline "Copied!" + toast feedback
  const onCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.email);
    } catch {
      const temp = document.createElement('textarea');
      temp.value = PROFILE.email;
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      temp.remove();
    }

    if (copyBtn) {
      copyBtn.textContent = 'Copied!';
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        if (copyBtn.isConnected) {
          copyBtn.textContent = 'Copy email';
        }
      }, 2000);
    }

    showToast('Email copied to clipboard');
  };

  copyBtn?.addEventListener('click', onCopyEmail);

  // 5. Back to top via smoothScroll controller
  const onBackToTop = () => {
    scrollToTarget(0, { immediate: reduceMotionQuery.matches });
  };

  backToTopBtn?.addEventListener('click', onBackToTop);

  activeFooterCleanup = () => {
    emailObserver?.disconnect();
    emailObserver = null;
    clearInterval(swapInterval);
    clearTimeout(swapRestoreTimer);
    clearSwappedLetter();
    clearTimeout(waveTimer);
    clearTimeout(popTimer);
    clearTimeout(copyTimer);
    rigBtn?.removeEventListener('click', triggerGreeting);
    hiBtn?.removeEventListener('click', triggerGreeting);
    copyBtn?.removeEventListener('click', onCopyEmail);
    backToTopBtn?.removeEventListener('click', onBackToTop);
  };
};
