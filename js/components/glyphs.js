/* Crisp inline geometric SVG glyphs matching jab.dev's visual grammar */

const GLYPHS = {
  spark: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M16 1.5l3.6 10.9L30.5 16l-10.9 3.6L16 30.5l-3.6-10.9L1.5 16l10.9-3.6L16 1.5z" fill="currentColor"/></svg>`,

  clover: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="currentColor"/><circle cx="21" cy="11" r="6.5" fill="currentColor"/><circle cx="11" cy="21" r="6.5" fill="currentColor"/><circle cx="21" cy="21" r="6.5" fill="currentColor"/></svg>`,

  starburst: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M16 1l2.8 6.8 6.8-2.8-2.8 6.8L31 16l-8.2 4.2 2.8 6.8-6.8-2.8L16 31l-2.8-6.8-6.8 2.8 2.8-6.8L1 16l8.2-4.2-2.8-6.8 6.8 2.8L16 1z" fill="currentColor"/></svg>`,

  pinwheel: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M16 2a14 14 0 0114 14H16V2zM30 16a14 14 0 01-14 14V16h14zM16 30A14 14 0 012 16h14v14zM2 16A14 14 0 0116 2v14H2z" fill="currentColor" opacity="0.22"/><path d="M16 2v14H5L16 2zm14 14H16V5l14 11zM16 30V16h11L16 30zM2 16h14v11L2 16z" fill="currentColor"/></svg>`,

  squareCircle: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect x="2" y="2" width="28" height="28" rx="6" fill="currentColor"/><circle cx="16" cy="16" r="8.5" fill="#10110f"/></svg>`,

  circleSquare: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="currentColor"/><rect x="10" y="10" width="12" height="12" rx="2" transform="rotate(14 16 16)" fill="#10110f"/></svg>`,

  atom: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><ellipse cx="16" cy="16" rx="13" ry="5.2" stroke="currentColor" stroke-width="2"/><ellipse cx="16" cy="16" rx="13" ry="5.2" transform="rotate(60 16 16)" stroke="currentColor" stroke-width="2"/><ellipse cx="16" cy="16" rx="13" ry="5.2" transform="rotate(120 16 16)" stroke="currentColor" stroke-width="2"/><circle cx="16" cy="16" r="2.6" fill="currentColor"/></svg>`,

  cross: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M12.5 3h7v9.5H29v7h-9.5V29h-7v-9.5H3v-7h9.5V3z" fill="currentColor"/></svg>`,

  dotGrid: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><circle cx="6" cy="6" r="3.6" fill="currentColor"/><circle cx="16" cy="6" r="3.6" fill="currentColor"/><circle cx="26" cy="6" r="3.6" fill="currentColor"/><circle cx="6" cy="16" r="3.6" fill="currentColor"/><circle cx="16" cy="16" r="3.6" fill="currentColor"/><circle cx="26" cy="16" r="3.6" fill="currentColor"/><circle cx="6" cy="26" r="3.6" fill="currentColor"/><circle cx="16" cy="26" r="3.6" fill="currentColor"/><circle cx="26" cy="26" r="3.6" fill="currentColor"/></svg>`,

  diamond: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2l3.2 6.8L22 12l-6.8 3.2L12 22l-3.2-6.8L2 12l6.8-3.2L12 2z" fill="currentColor"/></svg>`,

  arrowNe: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 17L17 7M17 7H8M17 7v9" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  arrowRight: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  arrowLeft: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  github: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/></svg>`,

  mail: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5" stroke="currentColor" stroke-width="2"/><path d="M4 7l8 6 8-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  terminal: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="2.5" y="4" width="19" height="16" rx="3" stroke="currentColor" stroke-width="2"/><path d="M7 9.5l3 2.5-3 2.5M12.5 14.5H17" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  code: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M8.5 7.5L4 12l4.5 4.5M15.5 7.5L20 12l-4.5 4.5M13.2 5l-2.4 14" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  voxelTerminal: `<svg viewBox="0 0 120 100" fill="none" aria-hidden="true">
    <path d="M18 18h84v58H18z" fill="#e8e5d8"/>
    <path d="M18 18l10-10h84l-10 10H18z" fill="#d2cfc0"/>
    <path d="M102 18l10-10v58l-10 10V18z" fill="#9c998c"/>
    <rect x="26" y="26" width="68" height="42" rx="4" fill="#10110f"/>
    <path d="M38 40l9 7-9 7M53 54h16" stroke="#c7ff3e" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M12 80h96l-6 12H18L12 80z" fill="#d2cfc0"/>
    <path d="M24 84h72" stroke="#10110f" stroke-opacity="0.25" stroke-width="3" stroke-dasharray="6 4"/>
  </svg>`,

  voxelBolt: `<svg viewBox="0 0 88 112" fill="none" aria-hidden="true">
    <path d="M50 4L14 60h26L28 108l46-60H46L50 4z" fill="#c7ff3e" stroke="#10110f" stroke-width="4" stroke-linejoin="round"/>
    <path d="M50 4l10 6L24 66H14L50 4z" fill="#e7ff9b" opacity="0.65"/>
  </svg>`,

  voxelBrackets: `<svg viewBox="0 0 112 88" fill="none" aria-hidden="true">
    <rect x="4" y="4" width="104" height="80" rx="16" fill="#1a1b18" stroke="#c7ff3e" stroke-width="3"/>
    <path d="M36 28L20 44l16 16M76 28l16 16-16 16M61 24L51 64" stroke="#c7ff3e" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
};

export const glyph = (name, className = '') => {
  const raw = GLYPHS[name] || GLYPHS.spark;
  if (!className) return raw;
  return raw.replace('<svg ', `<svg class="${className}" `);
};

export const renderGlyphInline = (name, extraClass = '') =>
  `<span class="glyph-inline ${extraClass}" aria-hidden="true">${glyph(name)}</span>`;

/**
 * Renders a display heading array with inline lime geometric glyph substitutions
 * and an animated solid lime underline bar.
 */
export const renderGlyphTitle = (parts, options = {}) => {
  const { tag = 'h2', sizeClass = 'disp-lg', underline = true, instant = false } = options;
  const inner = parts
    .map((part) => {
      if (part.type === 'glyph') {
        return renderGlyphInline(part.name, part.size === 'sm' ? 'glyph-inline--sm' : '');
      }
      return escapeHtml(part.value);
    })
    .join('');

  return `
    <div class="disp-block ${instant ? 'is-instant' : ''}">
      <${tag} class="disp ${sizeClass}">${inner}</${tag}>
      ${underline ? '<span class="disp-underline" aria-hidden="true"></span>' : ''}
    </div>
  `;
};

/**
 * Renders the rotating circular stamp badge used in hero & case study headers.
 */
export const renderStamp = (text, options = {}) => {
  const { id = 'stamp-text', href = '#work', icon = 'arrowNe', label = 'View selected work' } = options;
  const isExternal = /^https?:\/\//.test(href);
  const attrs = isExternal
    ? `href="${escapeAttr(href)}" target="_blank" rel="noopener noreferrer"`
    : `href="${escapeAttr(href)}" data-route`;

  return `
    <a class="stamp" ${attrs} aria-label="${escapeAttr(label)}">
      <svg class="stamp__ring" viewBox="0 0 120 120" aria-hidden="true">
        <defs>
          <path id="${escapeAttr(id)}" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
        </defs>
        <text fill="currentColor" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="500" letter-spacing="1.8">
          <textPath href="#${escapeAttr(id)}" startOffset="0%">${escapeHtml(text)}</textPath>
        </text>
      </svg>
      <span class="stamp__center">${glyph(icon)}</span>
    </a>
  `;
};

export const escapeHtml = (str = '') =>
  String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

export const escapeAttr = escapeHtml;
