import { PROFILE } from '../data/profile.js';
import { glyph, escapeHtml } from '../components/glyphs.js';
import { showToast } from '../components/footer.js';

const REASONS = [
  { id: 'Full-time engineering role', glyph: 'spark' },
  { id: 'Backend / Kafka systems build', glyph: 'pinwheel' },
  { id: 'AI / Computer vision product', glyph: 'atom' },
  { id: 'Full-stack web application', glyph: 'cross' },
];

const SCOPES = [
  { id: 'New MVP from scratch', glyph: 'starburst' },
  { id: 'API & architecture upgrade', glyph: 'dotGrid' },
  { id: 'ML model deployment & UI', glyph: 'clover' },
  { id: 'Technical collaboration', glyph: 'squareCircle' },
];

const TIMELINES = [
  { id: 'Immediately / ASAP', glyph: 'spark' },
  { id: 'Within 2–4 weeks', glyph: 'cross' },
  { id: 'Next quarter', glyph: 'pinwheel' },
  { id: 'Flexible / exploring', glyph: 'clover' },
];

export const renderInquire = () => {
  const html = `
    <section class="container">
      <div class="wizard-wrap" id="inquire-wizard"></div>
    </section>
  `;

  const mount = (root) => {
    const host = root.querySelector('#inquire-wizard');
    if (!host) return;

    const state = {
      step: 1,
      reason: '',
      scope: '',
      timeline: '',
      name: '',
      email: '',
      notes: '',
      error: '',
      submitted: false,
    };

    const buildBrief = () =>
      [
        `Hi Saidur,`,
        ``,
        `Reason: ${state.reason || 'Not specified'}`,
        `Focus / Scope: ${state.scope || 'Not specified'}`,
        `Timeline: ${state.timeline || 'Flexible'}`,
        `From: ${state.name} <${state.email}>`,
        ``,
        `Details:`,
        state.notes || '(No additional notes provided.)',
      ].join('\n');

    const renderStep = () => {
      const segs = [1, 2, 3, 4]
        .map((n) => `<div class="wizard-progress__seg ${n <= state.step ? 'is-done' : ''}"></div>`)
        .join('');

      let body = '';

      if (state.submitted) {
        const brief = buildBrief();
        const mailto = `mailto:${PROFILE.email}?subject=${encodeURIComponent(
          `[saidur.dev] ${state.reason || 'Inquiry'} from ${state.name}`
        )}&body=${encodeURIComponent(brief)}`;

        body = `
          <div class="wizard-card">
            <div class="status-pill" style="margin-bottom:20px"><span class="status-dot"></span>Brief ready to send</div>
            <h1 class="wizard-title">Thanks, ${escapeHtml(state.name)}!</h1>
            <p class="wizard-sub">Your project brief is packaged below. Copy it or launch your email client pre-addressed to ${escapeHtml(PROFILE.email)}.</p>
            <div class="brief-summary">${escapeHtml(brief)}</div>
            <div class="wizard-actions">
              <div style="display:flex;flex-wrap:wrap;gap:10px">
                <a href="${mailto}" class="pill pill--signal">Open email client ${glyph('arrowNe')}</a>
                <button type="button" id="copy-brief-btn" class="pill pill--outline">Copy brief</button>
              </div>
              <button type="button" id="wizard-reset-btn" class="pill pill--outline pill--sm">Start over</button>
            </div>
          </div>
        `;
      } else if (state.step === 1) {
        body = `
          <div class="wizard-card">
            <h1 class="wizard-title">What are we building?</h1>
            <p class="wizard-sub">Pick the closest match so I can reply with the most relevant context.</p>
            <div class="wizard-options">
              ${REASONS.map(
                (opt) => `
                <button type="button" class="wizard-opt ${state.reason === opt.id ? 'is-selected' : ''}" data-field="reason" data-value="${escapeHtml(opt.id)}">
                  <span>${escapeHtml(opt.id)}</span>
                  <span style="width:22px;height:22px;flex-shrink:0;color:${state.reason === opt.id ? 'var(--on-signal)' : 'var(--signal)'}">${glyph(opt.glyph)}</span>
                </button>
              `
              ).join('')}
            </div>
            ${state.error ? `<p class="wizard-error">${escapeHtml(state.error)}</p>` : ''}
            <div class="wizard-actions">
              <a href="/" data-route class="pill pill--outline pill--sm">← Back home</a>
              <button type="button" id="wizard-next" class="pill pill--signal">Continue ${glyph('arrowRight')}</button>
            </div>
          </div>
        `;
      } else if (state.step === 2) {
        body = `
          <div class="wizard-card">
            <h1 class="wizard-title">Where do you need help?</h1>
            <p class="wizard-sub">Select the primary scope for this engagement or role.</p>
            <div class="wizard-options">
              ${SCOPES.map(
                (opt) => `
                <button type="button" class="wizard-opt ${state.scope === opt.id ? 'is-selected' : ''}" data-field="scope" data-value="${escapeHtml(opt.id)}">
                  <span>${escapeHtml(opt.id)}</span>
                  <span style="width:22px;height:22px;flex-shrink:0;color:${state.scope === opt.id ? 'var(--on-signal)' : 'var(--signal)'}">${glyph(opt.glyph)}</span>
                </button>
              `
              ).join('')}
            </div>
            ${state.error ? `<p class="wizard-error">${escapeHtml(state.error)}</p>` : ''}
            <div class="wizard-actions">
              <button type="button" id="wizard-back" class="pill pill--outline pill--sm">← Back</button>
              <button type="button" id="wizard-next" class="pill pill--signal">Continue ${glyph('arrowRight')}</button>
            </div>
          </div>
        `;
      } else if (state.step === 3) {
        body = `
          <div class="wizard-card">
            <h1 class="wizard-title">Target timeline</h1>
            <p class="wizard-sub">Roughly when would you like to kick off or hire?</p>
            <div class="wizard-options">
              ${TIMELINES.map(
                (opt) => `
                <button type="button" class="wizard-opt ${state.timeline === opt.id ? 'is-selected' : ''}" data-field="timeline" data-value="${escapeHtml(opt.id)}">
                  <span>${escapeHtml(opt.id)}</span>
                  <span style="width:22px;height:22px;flex-shrink:0;color:${state.timeline === opt.id ? 'var(--on-signal)' : 'var(--signal)'}">${glyph(opt.glyph)}</span>
                </button>
              `
              ).join('')}
            </div>
            ${state.error ? `<p class="wizard-error">${escapeHtml(state.error)}</p>` : ''}
            <div class="wizard-actions">
              <button type="button" id="wizard-back" class="pill pill--outline pill--sm">← Back</button>
              <button type="button" id="wizard-next" class="pill pill--signal">Continue ${glyph('arrowRight')}</button>
            </div>
          </div>
        `;
      } else {
        body = `
          <form class="wizard-card" id="wizard-form" novalidate>
            <h1 class="wizard-title">Share the details</h1>
            <p class="wizard-sub">I'll format a ready-to-send brief and reply within 24 hours.</p>
            <div class="wizard-fields">
              <div class="field">
                <label for="inq-name">Your name *</label>
                <input id="inq-name" type="text" required value="${escapeHtml(state.name)}" placeholder="Alex Rivera" />
              </div>
              <div class="field">
                <label for="inq-email">Email address *</label>
                <input id="inq-email" type="email" required value="${escapeHtml(state.email)}" placeholder="alex@company.com" />
              </div>
              <div class="field">
                <label for="inq-notes">Project or role notes</label>
                <textarea id="inq-notes" placeholder="Goals, tech stack, links, or key constraints...">${escapeHtml(state.notes)}</textarea>
              </div>
            </div>
            ${state.error ? `<p class="wizard-error">${escapeHtml(state.error)}</p>` : ''}
            <div class="wizard-actions">
              <button type="button" id="wizard-back" class="pill pill--outline pill--sm">← Back</button>
              <button type="submit" class="pill pill--signal">Prepare brief ${glyph('arrowRight')}</button>
            </div>
          </form>
        `;
      }

      const labels = ['Reason', 'Scope', 'Timeline', 'Details'];
      host.innerHTML = `
        <div class="wizard-top">
          <span class="wizard-step-label">Step ${state.step} of 4 · ${labels[state.step - 1]}</span>
          <span class="status-pill"><span class="status-dot"></span>${escapeHtml(PROFILE.replyTime)}</span>
        </div>
        <div class="wizard-progress" aria-hidden="true">${segs}</div>
        ${body}
      `;

      // Bind option tiles
      host.querySelectorAll('.wizard-opt').forEach((btn) => {
        btn.addEventListener('click', () => {
          state[btn.dataset.field] = btn.dataset.value;
          state.error = '';
          renderStep();
        });
      });

      host.querySelector('#wizard-back')?.addEventListener('click', () => {
        state.error = '';
        state.step = Math.max(1, state.step - 1);
        renderStep();
      });

      host.querySelector('#wizard-next')?.addEventListener('click', () => {
        if (state.step === 1 && !state.reason) {
          state.error = 'Select an option to continue.';
          renderStep();
          return;
        }
        if (state.step === 2 && !state.scope) {
          state.error = 'Select a scope option to continue.';
          renderStep();
          return;
        }
        if (state.step === 3 && !state.timeline) {
          state.error = 'Pick a rough timeline to continue.';
          renderStep();
          return;
        }
        state.error = '';
        state.step = Math.min(4, state.step + 1);
        renderStep();
      });

      host.querySelector('#wizard-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        state.name = host.querySelector('#inq-name')?.value.trim() || '';
        state.email = host.querySelector('#inq-email')?.value.trim() || '';
        state.notes = host.querySelector('#inq-notes')?.value.trim() || '';
        if (!state.name || !state.email || !state.email.includes('@')) {
          state.error = 'Please enter your name and a valid email address.';
          renderStep();
          return;
        }
        state.error = '';
        state.submitted = true;
        renderStep();
      });

      host.querySelector('#copy-brief-btn')?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(buildBrief());
          showToast('Brief copied to clipboard');
        } catch {
          showToast('Select the brief text to copy');
        }
      });

      host.querySelector('#wizard-reset-btn')?.addEventListener('click', () => {
        state.step = 1;
        state.reason = '';
        state.scope = '';
        state.timeline = '';
        state.name = '';
        state.email = '';
        state.notes = '';
        state.error = '';
        state.submitted = false;
        renderStep();
      });
    };

    renderStep();
  };

  return {
    title: 'Inquire — saidur.dev',
    html,
    mount,
  };
};
