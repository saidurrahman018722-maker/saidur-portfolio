import { PROFILE } from '../data/profile.js';
import { glyph, escapeHtml } from './glyphs.js';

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

  footer.innerHTML = `
    <div class="container">
      <div class="footer__grid">
        <div>
          <h2 class="footer__heading">
            <span>let's t</span><span class="glyph-inline glyph-inline--sm">${glyph('circleSquare')}</span><span>lk</span>
          </h2>
          <a href="mailto:${escapeHtml(PROFILE.email)}" class="footer__email" aria-label="Send email to Saidur Rahman">
            ${escapeHtml(PROFILE.emailUser)}<span class="accent-at">@</span><br />${escapeHtml(PROFILE.emailDomain)}<span class="accent-tld">${escapeHtml(PROFILE.emailTld)}</span>
          </a>

          <div class="footer__open">
            <p class="footer__open-label">I'm open to</p>
            <div class="footer__pills">
              ${PROFILE.openTo.map((item) => `<span class="pill pill--tag">${escapeHtml(item)}</span>`).join('')}
            </div>
          </div>

          <div class="footer__ctas">
            <button id="copy-email-btn" class="pill pill--signal" type="button">Copy email</button>
            <a href="/inquire" data-route class="pill pill--outline">Send project details ${glyph('arrowRight')}</a>
          </div>

          <div class="footer__socials">
            <a href="${escapeHtml(PROFILE.githubUrl)}" target="_blank" rel="noopener noreferrer" class="circle-btn" aria-label="GitHub">
              ${glyph('github')}
            </a>
            <a href="mailto:${escapeHtml(PROFILE.email)}" class="circle-btn" aria-label="Email">
              ${glyph('mail')}
            </a>
            <a href="/work" data-route class="circle-btn" aria-label="Browse all projects">
              ${glyph('code')}
            </a>
            <a href="/labs" data-route class="circle-btn" aria-label="Explore Labs">
              ${glyph('terminal')}
            </a>
          </div>
        </div>

        <div class="footer__art">
          <div class="footer__speech">Hi there! <span style="color:var(--on-signal);width:14px;height:14px;display:inline-flex">${glyph('spark')}</span></div>
          <img class="footer__portrait" src="/assets/footer_wave.png" alt="Saidur Rahman waving hello" />
        </div>
      </div>

      <div class="footer__bottom">
        <span>© ${escapeHtml(PROFILE.year)} SAIDUR.DEV</span>
        <span>${escapeHtml(PROFILE.location)}</span>
        <button id="back-to-top-btn" class="footer__top-btn" type="button">Back to top ↑</button>
      </div>
    </div>
  `;

  footer.querySelector('#copy-email-btn')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.email);
      showToast('Email copied to clipboard');
    } catch {
      const temp = document.createElement('textarea');
      temp.value = PROFILE.email;
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      temp.remove();
      showToast('Email copied to clipboard');
    }
  });

  footer.querySelector('#back-to-top-btn')?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
};
