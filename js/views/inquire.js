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

const STEP_LABELS = ['Reason', 'Scope', 'Timeline & details', 'Review & edit'];

export const renderInquire = () => {
  const html = `
    <section class="iw">
      <div class="container" id="inquire-wizard"></div>
    </section>
  `;

  const mount = (root) => {
    const host = root.querySelector('#inquire-wizard');
    if (!host) return () => {};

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

    const syncDetailsFromDom = () => {
      const nameEl = host.querySelector('#inq-name');
      const emailEl = host.querySelector('#inq-email');
      const notesEl = host.querySelector('#inq-notes');
      if (nameEl) state.name = nameEl.value;
      if (emailEl) state.email = emailEl.value;
      if (notesEl) state.notes = notesEl.value;
    };

    const buildBrief = () =>
      [
        `Hi Saidur,`,
        ``,
        `Reason: ${state.reason || 'Not specified'}`,
        `Focus / Scope: ${state.scope || 'Not specified'}`,
        `Timeline: ${state.timeline || 'Flexible'}`,
        `From: ${state.name.trim()} <${state.email.trim()}>`,
        ``,
        `Details:`,
        state.notes.trim() || '(No additional notes provided.)',
      ].join('\n');

    const renderOptions = (items, field, selectedValue, groupLabel) => `
      <div class="iw-opts" role="group" aria-label="${escapeHtml(groupLabel)}">
        ${items
          .map((opt, idx) => {
            const pressed = selectedValue === opt.id;
            return `
              <button
                type="button"
                class="iw-opt"
                data-field="${escapeHtml(field)}"
                data-value="${escapeHtml(opt.id)}"
                aria-pressed="${pressed ? 'true' : 'false'}"
              >
                <span class="iw-num">0${idx + 1}</span>
                <span class="iw-g" aria-hidden="true">${glyph(opt.glyph)}</span>
                <span>${escapeHtml(opt.id)}</span>
              </button>
            `;
          })
          .join('')}
      </div>
    `;

    const validateCurrentStep = () => {
      if (state.step === 1 && !state.reason) {
        state.error = 'Select a reason to continue.';
        return false;
      }
      if (state.step === 2 && !state.scope) {
        state.error = 'Select a scope option to continue.';
        return false;
      }
      if (state.step === 3) {
        syncDetailsFromDom();
        if (!state.timeline) {
          state.error = 'Pick a rough timeline to continue.';
          return false;
        }
        const trimmedName = state.name.trim();
        const trimmedEmail = state.email.trim();
        if (!trimmedName || !trimmedEmail || !trimmedEmail.includes('@')) {
          state.error = 'Please enter your name and a valid email address.';
          return false;
        }
      }
      return true;
    };

    const advanceOrSubmit = () => {
      if (state.step < 4) {
        if (!validateCurrentStep()) {
          renderStep();
          return;
        }
        state.error = '';
        state.step = Math.min(4, state.step + 1);
        renderStep();
        return;
      }

      if (!state.reason) {
        state.step = 1;
        state.error = 'Select a reason to continue.';
        renderStep();
        return;
      }
      if (!state.scope) {
        state.step = 2;
        state.error = 'Select a scope option to continue.';
        renderStep();
        return;
      }
      const trimmedName = state.name.trim();
      const trimmedEmail = state.email.trim();
      if (!state.timeline || !trimmedName || !trimmedEmail || !trimmedEmail.includes('@')) {
        state.step = 3;
        state.error = !state.timeline
          ? 'Pick a rough timeline to continue.'
          : 'Please enter your name and a valid email address.';
        renderStep();
        return;
      }

      state.name = trimmedName;
      state.email = trimmedEmail;
      state.notes = state.notes.trim();
      state.error = '';
      state.submitted = true;
      renderStep();
    };

    const renderTopBar = (labelText) => {
      const bars = [1, 2, 3, 4]
        .map((n) => `<i class="${n <= state.step || state.submitted ? 'is-on' : ''}"></i>`)
        .join('');

      return `
        <div class="iw-top">
          <div class="iw-prog">
            <span>${escapeHtml(labelText)}</span>
            <span class="iw-bar" aria-hidden="true">${bars}</span>
          </div>
          <div class="iw-fast">
            <span class="status-dot" aria-hidden="true"></span>
            <span>${escapeHtml(PROFILE.replyTime)}</span>
            <span aria-hidden="true">·</span>
            <a href="mailto:${escapeHtml(PROFILE.email)}">${escapeHtml(PROFILE.email)}</a>
          </div>
        </div>
      `;
    };

    const renderStep = () => {
      if (state.submitted) {
        const brief = buildBrief();
        const mailto = `mailto:${PROFILE.email}?subject=${encodeURIComponent(
          `[saidur.dev] ${state.reason || 'Inquiry'} from ${state.name}`
        )}&body=${encodeURIComponent(brief)}`;

        host.innerHTML = `
          <div class="iw-form">
            ${renderTopBar('Brief ready · 4 of 4')}
            <div class="iw-step">
              <div class="status-pill" style="margin-bottom:20px"><span class="status-dot"></span>Brief ready</div>
              <h1 class="iw-h">Thanks, ${escapeHtml(state.name)}!</h1>
              <p class="iw-sub">Your project brief is packaged below. Copy it or launch your email client pre-addressed to ${escapeHtml(PROFILE.email)}.</p>
              <div class="brief-summary">${escapeHtml(brief)}</div>
              <div class="iw-nav">
                <div style="display:flex;flex-wrap:wrap;gap:10px">
                  <a href="${mailto}" class="pill pill--signal">Open email client ${glyph('arrowNe')}</a>
                  <button type="button" id="copy-brief-btn" class="pill pill--outline">Copy brief</button>
                </div>
                <button type="button" id="wizard-reset-btn" class="pill pill--outline pill--sm">Start over</button>
              </div>
            </div>
          </div>
        `;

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
        return;
      }

      let stepBody = '';
      let navHtml = '';

      if (state.step === 1) {
        stepBody = `
          <h1 class="iw-h">What are we building?</h1>
          <p class="iw-sub">Pick the closest match so I can reply with the most relevant context. Keys 1–4 also toggle.</p>
          ${renderOptions(REASONS, 'reason', state.reason, 'Project or role reason')}
        `;
        navHtml = `
          <a href="/" data-route class="pill pill--outline pill--sm">← Back home</a>
          <button type="submit" id="wizard-next" class="pill pill--signal">Continue ${glyph('arrowRight')}</button>
        `;
      } else if (state.step === 2) {
        stepBody = `
          <h1 class="iw-h">Where do you need help?</h1>
          <p class="iw-sub">Select the primary scope for this engagement or role.</p>
          ${renderOptions(SCOPES, 'scope', state.scope, 'Primary scope')}
        `;
        navHtml = `
          <button type="button" id="wizard-back" class="pill pill--outline pill--sm">← Back</button>
          <button type="submit" id="wizard-next" class="pill pill--signal">Continue ${glyph('arrowRight')}</button>
        `;
      } else if (state.step === 3) {
        stepBody = `
          <h1 class="iw-h">Timeline &amp; details</h1>
          <p class="iw-sub">Pick a rough timeline and share how I can reach you.</p>
          ${renderOptions(TIMELINES, 'timeline', state.timeline, 'Target timeline')}
          <div class="iw-fields">
            <div class="iw-f">
              <label for="inq-name">Your name *</label>
              <input id="inq-name" name="name" type="text" required autocomplete="name" value="${escapeHtml(state.name)}" placeholder="Alex Rivera" />
            </div>
            <div class="iw-f">
              <label for="inq-email">Email address *</label>
              <input id="inq-email" name="email" type="email" required autocomplete="email" value="${escapeHtml(state.email)}" placeholder="alex@company.com" />
            </div>
            <div class="iw-f">
              <label for="inq-notes">Project or role notes</label>
              <textarea id="inq-notes" name="notes" placeholder="Goals, tech stack, links, or key constraints...">${escapeHtml(state.notes)}</textarea>
            </div>
          </div>
        `;
        navHtml = `
          <button type="button" id="wizard-back" class="pill pill--outline pill--sm">← Back</button>
          <button type="submit" id="wizard-next" class="pill pill--signal">Review brief ${glyph('arrowRight')}</button>
        `;
      } else {
        stepBody = `
          <h1 class="iw-h">Review &amp; send</h1>
          <p class="iw-sub">Double-check your brief or jump back to edit any detail before preparing it.</p>
          <div class="iw-rev">
            <dl class="iw-sum">
              <div class="iw-sum-row">
                <dt>Reason</dt>
                <dd>${escapeHtml(state.reason)}</dd>
                <button type="button" class="iw-edit" data-edit-step="1">Edit</button>
              </div>
              <div class="iw-sum-row">
                <dt>Scope</dt>
                <dd>${escapeHtml(state.scope)}</dd>
                <button type="button" class="iw-edit" data-edit-step="2">Edit</button>
              </div>
              <div class="iw-sum-row">
                <dt>Timeline</dt>
                <dd>${escapeHtml(state.timeline)}</dd>
                <button type="button" class="iw-edit" data-edit-step="3">Edit</button>
              </div>
              <div class="iw-sum-row">
                <dt>Name</dt>
                <dd>${escapeHtml(state.name)}</dd>
                <button type="button" class="iw-edit" data-edit-step="3" data-focus-id="inq-name">Edit</button>
              </div>
              <div class="iw-sum-row">
                <dt>Email</dt>
                <dd>${escapeHtml(state.email)}</dd>
                <button type="button" class="iw-edit" data-edit-step="3" data-focus-id="inq-email">Edit</button>
              </div>
              <div class="iw-sum-row">
                <dt>Notes</dt>
                <dd>${escapeHtml(state.notes.trim() || 'No additional notes')}</dd>
                <button type="button" class="iw-edit" data-edit-step="3" data-focus-id="inq-notes">Edit</button>
              </div>
            </dl>
            <aside class="iw-next" aria-label="What happens next">
              <h3>What happens next</h3>
              <ul>
                <li>Your brief stays local until you copy or open your email client.</li>
                <li>I review architecture, stack fit, and timeline within 24 hours.</li>
                <li>You get a direct reply with next steps or a quick call link.</li>
              </ul>
            </aside>
          </div>
        `;
        navHtml = `
          <button type="button" id="wizard-back" class="pill pill--outline pill--sm">← Back</button>
          <button type="submit" id="wizard-submit" class="pill pill--signal">Prepare brief ${glyph('arrowRight')}</button>
        `;
      }

      host.innerHTML = `
        <form class="iw-form" id="inquire-form" novalidate>
          ${renderTopBar(`Step ${state.step} of 4 · ${STEP_LABELS[state.step - 1]}`)}
          <div class="iw-step">
            ${stepBody}
            ${state.error ? `<p class="iw-err" role="alert">${escapeHtml(state.error)}</p>` : ''}
            <div class="iw-nav">
              ${navHtml}
            </div>
          </div>
        </form>
      `;

      const form = host.querySelector('#inquire-form');

      host.querySelectorAll('.iw-opt').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (state.step === 3) syncDetailsFromDom();
          state[btn.dataset.field] = btn.dataset.value;
          state.error = '';
          renderStep();
        });
      });

      const bindLiveInput = (selector, key) => {
        const el = host.querySelector(selector);
        if (!el) return;
        el.addEventListener('input', () => {
          state[key] = el.value;
          if (state.error) {
            state.error = '';
            host.querySelector('.iw-err')?.remove();
          }
        });
      };

      bindLiveInput('#inq-name', 'name');
      bindLiveInput('#inq-email', 'email');
      bindLiveInput('#inq-notes', 'notes');

      host.querySelector('#wizard-back')?.addEventListener('click', () => {
        if (state.step === 3) syncDetailsFromDom();
        state.error = '';
        state.step = Math.max(1, state.step - 1);
        renderStep();
      });

      host.querySelectorAll('.iw-edit').forEach((btn) => {
        btn.addEventListener('click', () => {
          const targetStep = Number.parseInt(btn.dataset.editStep || '1', 10);
          const focusId = btn.dataset.focusId || '';
          state.error = '';
          state.step = Math.min(4, Math.max(1, targetStep));
          renderStep();
          if (focusId) {
            host.querySelector(`#${focusId}`)?.focus();
          } else {
            host.querySelector('.iw-opt')?.focus();
          }
        });
      });

      form?.addEventListener('submit', (e) => {
        e.preventDefault();
        advanceOrSubmit();
      });
    };

    const onKeyDown = (e) => {
      if (state.submitted) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const active = document.activeElement;
      if (
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.tagName === 'SELECT' ||
          active.isContentEditable)
      ) {
        return;
      }

      if (state.step === 1 || state.step === 2) {
        const num = Number.parseInt(e.key, 10);
        const list = state.step === 1 ? REASONS : SCOPES;
        if (num >= 1 && num <= list.length) {
          const field = state.step === 1 ? 'reason' : 'scope';
          const chosen = list[num - 1].id;
          state[field] = state[field] === chosen ? '' : chosen;
          state.error = '';
          renderStep();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown);
    renderStep();

    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  };

  return {
    title: 'Inquire — saidur.dev',
    html,
    mount,
  };
};
