/* Crisp inline geometric SVG glyphs matching jab.dev's visual grammar */

const GLYPHS = {
  spark: `<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><path d="M50 4L61.5 38.5L96 50L61.5 61.5L50 96L38.5 61.5L4 50L38.5 38.5Z" fill="currentColor"/></svg>`,

  clover: `<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><circle cx="34" cy="34" r="21" fill="currentColor"/><circle cx="66" cy="34" r="21" fill="currentColor"/><circle cx="34" cy="66" r="21" fill="currentColor"/><circle cx="66" cy="66" r="21" fill="currentColor"/></svg>`,

  starburst: `<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><path d="M50 3L59 24L80 16L71 37L97 50L71 63L80 84L59 76L50 97L41 76L20 84L29 63L3 50L29 37L20 16L41 24Z" fill="currentColor"/></svg>`,

  pinwheel: `<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><path d="M50 50 L50 12 A38 38 0 0 1 88 50Z" transform="rotate(0 50 50) translate(0 -10)" fill="currentColor"/><path d="M50 50 L50 12 A38 38 0 0 1 88 50Z" transform="rotate(90 50 50) translate(0 -10)" fill="currentColor"/><path d="M50 50 L50 12 A38 38 0 0 1 88 50Z" transform="rotate(180 50 50) translate(0 -10)" fill="currentColor"/><path d="M50 50 L50 12 A38 38 0 0 1 88 50Z" transform="rotate(270 50 50) translate(0 -10)" fill="currentColor"/></svg>`,

  squareCircle: `<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><path d="M25 6H75A19 19 0 0 1 94 25V75A19 19 0 0 1 75 94H25A19 19 0 0 1 6 75V25A19 19 0 0 1 25 6Z M50 25A25 25 0 1 0 50 75A25 25 0 1 0 50 25Z" fill="currentColor" fill-rule="evenodd" clip-rule="evenodd"/></svg>`,

  circleSquare: `<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><path d="M50 6A44 44 0 1 0 50 94A44 44 0 1 0 50 6Z M36.2 27L73 36.2L63.8 73L27 63.8Z" fill="currentColor" fill-rule="evenodd" clip-rule="evenodd"/></svg>`,

  atom: `<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><ellipse cx="50" cy="50" rx="41" ry="16.5" stroke="currentColor" stroke-width="6.5"/><ellipse cx="50" cy="50" rx="41" ry="16.5" transform="rotate(60 50 50)" stroke="currentColor" stroke-width="6.5"/><ellipse cx="50" cy="50" rx="41" ry="16.5" transform="rotate(120 50 50)" stroke="currentColor" stroke-width="6.5"/><circle cx="50" cy="50" r="8.5" fill="currentColor"/></svg>`,

  cross: `<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><path d="M30 2 H70 L62 30 L70 38 L98 30 V70 L70 62 L62 70 L70 98 H30 L38 70 L30 62 L2 70 V30 L30 38 L38 30Z" fill="currentColor"/></svg>`,

  dotGrid: `<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><circle cx="19" cy="19" r="11" fill="currentColor"/><circle cx="50" cy="19" r="11" fill="currentColor"/><circle cx="81" cy="19" r="11" fill="currentColor"/><circle cx="19" cy="50" r="11" fill="currentColor"/><circle cx="50" cy="50" r="11" fill="currentColor"/><circle cx="81" cy="50" r="11" fill="currentColor"/><circle cx="19" cy="81" r="11" fill="currentColor"/><circle cx="50" cy="81" r="11" fill="currentColor"/><circle cx="81" cy="81" r="11" fill="currentColor"/></svg>`,

  tri: `<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><path d="M50 9L92 84H8Z M50 48.5A12.5 12.5 0 1 0 50 73.5A12.5 12.5 0 1 0 50 48.5Z" fill="currentColor" fill-rule="evenodd" clip-rule="evenodd"/></svg>`,

  orbit: `<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><circle cx="50" cy="50" r="35" stroke="currentColor" stroke-width="7.5" stroke-dasharray="56 18"/><circle cx="50" cy="50" r="14" fill="currentColor"/><circle cx="81" cy="25" r="8" fill="currentColor"/></svg>`,

  ast: `<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><path d="M50 7V93M7 50H93M19.6 19.6L80.4 80.4M80.4 19.6L19.6 80.4" stroke="currentColor" stroke-width="11" stroke-linecap="round"/></svg>`,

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

const SYMBOL_MAP = {
  burst: 'g-burst',
  starburst: 'g-burst',
  spark: 'g-spark',
  clover: 'g-clover',
  pinwheel: 'g-pinwheel',
  sqcirc: 'g-sqcirc',
  squareCircle: 'g-sqcirc',
  circsq: 'g-circsq',
  circleSquare: 'g-circsq',
  atom: 'g-atom',
  cross: 'g-cross',
  dots: 'g-dots',
  dotGrid: 'g-dots',
  tri: 'g-tri',
  orbit: 'g-orbit',
  ast: 'g-ast',
};

export const SPIN_GLYPHS = new Set([
  'burst',
  'starburst',
  'ast',
  'rays',
  'flower',
  'pinwheel',
  'tri',
  'orbit',
  'cross',
  'spark',
]);

export const glyph = (name, className = '') => {
  const raw = GLYPHS[name] || GLYPHS.spark;
  if (!className) return raw;
  return raw.replace('<svg ', `<svg class="${escapeAttr(className)}" `);
};

/**
 * Hero / Wave opt-in symbol <use> helper styled with .gl (lime fill + subtle stroke).
 */
export const renderHeroGlyph = (name, options = {}) => {
  const { spin = false, extraClass = '' } = options;
  const symbolId = SYMBOL_MAP[name] || 'g-spark';
  const cls = ['gl', spin ? 'spin' : '', extraClass].filter(Boolean).join(' ');
  return `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true"><use href="#${symbolId}" /></svg>`;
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
 * Renders the rotating circular stamp badge used in hero (.ring + decagon .core)
 * and case study headers (.stamp + .stamp__center).
 */
export const renderStamp = (text, options = {}) => {
  const {
    id = 'stamp-text',
    href = '#work',
    icon = 'arrowNe',
    label = 'View selected work',
    variant = 'stamp',
    fullRing = false,
  } = options;
  const isExternal = /^https?:\/\//.test(href);
  const attrs = isExternal
    ? `href="${escapeAttr(href)}" target="_blank" rel="noopener noreferrer"`
    : `href="${escapeAttr(href)}" data-route`;

  const isRing = variant === 'ring' || fullRing;
  const rootClass = isRing ? 'ring' : 'stamp';
  const svgClass = isRing ? 'ring__svg' : 'stamp__ring';
  const centerClass = isRing ? 'core' : 'stamp__center';
  const textLenAttr = fullRing ? ' textLength="250" lengthAdjust="spacing"' : '';

  return `
    <a class="${rootClass}" ${attrs} aria-label="${escapeAttr(label)}">
      <svg class="${svgClass}" viewBox="0 0 120 120" aria-hidden="true">
        <defs>
          <path id="${escapeAttr(id)}" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
        </defs>
        <text fill="currentColor" font-family="IBM Plex Mono, monospace" font-size="${isRing ? '8.4' : '9.5'}" font-weight="500" letter-spacing="${isRing ? '1.35' : '1.8'}">
          <textPath href="#${escapeAttr(id)}" startOffset="0%"${textLenAttr}>${escapeHtml(text)}</textPath>
        </text>
      </svg>
      <span class="${centerClass}">${glyph(icon)}</span>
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

