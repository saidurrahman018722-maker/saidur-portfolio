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
  globe: 'g-globe',
  rays: 'g-rays',
  flower: 'g-flower',
  ddd: 'g-ddd',
  arcs: 'g-arcs',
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

export const SWAP_GLYPHS = [
  'burst',
  'spark',
  'clover',
  'pinwheel',
  'flower',
  'sqcirc',
  'circsq',
  'cross',
];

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

/**
 * Renders an inline geometric `.emo.emo-g` glyph inside editorial copy and display lines.
 */
export const renderEmoGlyph = (name, options = {}) => {
  const { spin = SPIN_GLYPHS.has(name) } = options;
  const symbolId = SYMBOL_MAP[name] || 'g-spark';
  const cls = ['gl', spin ? 'spin' : ''].filter(Boolean).join(' ');
  return `<span class="emo emo-g" data-g="${escapeAttr(name)}" aria-hidden="true"><svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><use href="#${symbolId}" /></svg></span>`;
};

/**
 * Renders a split-character `[data-gs]` heading that periodically swaps individual
 * letters with geometric lime SVG glyphs when visible.
 */
export const renderGlyphSwapHeading = (text, options = {}) => {
  const { tag = 'h2', id = '', className = 'disp', underline = true } = options;
  const classes = [className, underline ? 'gs-ul' : ''].filter(Boolean).join(' ');
  const tokens = String(text).split(/(\s+)/).filter(Boolean);
  const inner = tokens
    .map((tok) => {
      if (/^\s+$/.test(tok)) {
        return `<span>${escapeHtml(tok)}</span>`;
      }
      const chars = [...tok]
        .map((ch) => `<span class="g">${escapeHtml(ch)}</span>`)
        .join('');
      return `<span class="gw" aria-hidden="true">${chars}</span>`;
    })
    .join('');

  return `<${tag}${id ? ` id="${escapeAttr(id)}"` : ''} class="${escapeAttr(classes)}" data-gs="" aria-label="${escapeAttr(text)}">${inner}</${tag}>`;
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

/* ==========================================================================
   Isometric 3D SVG Voxel Props (Segment 2 — Statement Parallax)
   Pure flat-shaded isometric <polygon> geometry with zero <defs>/id collisions.
   ========================================================================== */

const VOXEL_PALETTES = {
  bone: { top: '#f2f0e8', left: '#dcd8ca', right: '#aba798', stroke: '#232420' },
  boneSoft: { top: '#faf8f2', left: '#e6e2d5', right: '#bab6a8', stroke: '#232420' },
  lime: { top: '#e2ff8a', left: '#c7ff3e', right: '#8ec41d', stroke: '#1a1b18' },
  limeFlat: { top: '#c7ff3e', left: '#232420', right: '#10110f', stroke: '#10110f' },
  limeSoft: { top: '#e9f7b0', left: '#232420', right: '#10110f', stroke: '#10110f' },
  dark: { top: '#2e2f2b', left: '#1f201c', right: '#10110f', stroke: '#0b0c0a' },
  obsidian: { top: '#1a1b18', left: '#121310', right: '#090a08', stroke: '#050504' },
  coffee: { top: '#3c2619', left: '#291a10', right: '#1a100a', stroke: '#10110f' },
  lavender: { top: '#d2c5fa', left: '#b9a7ee', right: '#8a74cc', stroke: '#1a1b18' },
  amber: { top: '#ffe178', left: '#ffc83d', right: '#d69714', stroke: '#1a1b18' },
};

const renderIsoVoxelMesh = (voxels, opts = {}) => {
  const {
    vx = [1, 0.52],
    vy = [-1, 0.52],
    vz = [0, -1.12],
    size = 128,
    pad = 10,
    strokeWidth = 0.55,
    extraMarkup = null,
  } = opts;

  const map = new Map();
  for (const v of voxels) {
    map.set(`${v.x},${v.y},${v.z}`, v);
  }

  const project = (x, y, z) => [
    x * vx[0] + y * vy[0] + z * vz[0],
    x * vx[1] + y * vy[1] + z * vz[1],
  ];

  // Compute tight bounds across all voxel corners
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const v of voxels) {
    for (let dx = 0; dx <= 1; dx++) {
      for (let dy = 0; dy <= 1; dy++) {
        for (let dz = 0; dz <= 1; dz++) {
          const [px, py] = project(v.x + dx, v.y + dy, v.z + dz);
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
      }
    }
  }

  const spanX = Math.max(1e-3, maxX - minX);
  const spanY = Math.max(1e-3, maxY - minY);
  const scale = Math.min((size - pad * 2) / spanX, (size - pad * 2) / spanY);
  const ox = (size - spanX * scale) / 2 - minX * scale;
  const oy = (size - spanY * scale) / 2 - minY * scale;

  const pt = (x, y, z) => {
    const [px, py] = project(x, y, z);
    return `${(ox + px * scale).toFixed(1)},${(oy + py * scale).toFixed(1)}`;
  };

  // Back-to-front topological order for (+x, +y, +z) camera octant
  const sorted = [...voxels].sort(
    (a, b) => a.x + a.y + a.z - (b.x + b.y + b.z) || a.z - b.z || a.x - b.x
  );

  const polys = [];
  for (const v of sorted) {
    const pal = VOXEL_PALETTES[v.p] || VOXEL_PALETTES.bone;
    const { x, y, z } = v;
    const sw = v.sw ?? strokeWidth;
    const strokeAttr = sw > 0 ? ` stroke="${pal.stroke}" stroke-width="${sw}" stroke-linejoin="round"` : '';

    // +Y face (left/front)
    if (!map.has(`${x},${y + 1},${z}`)) {
      const pts = `${pt(x, y + 1, z + 1)} ${pt(x + 1, y + 1, z + 1)} ${pt(x + 1, y + 1, z)} ${pt(x, y + 1, z)}`;
      polys.push(`<polygon points="${pts}" fill="${pal.left}"${strokeAttr}/>`);
    }
    // +X face (right)
    if (!map.has(`${x + 1},${y},${z}`)) {
      const pts = `${pt(x + 1, y, z + 1)} ${pt(x + 1, y + 1, z + 1)} ${pt(x + 1, y + 1, z)} ${pt(x + 1, y, z)}`;
      polys.push(`<polygon points="${pts}" fill="${pal.right}"${strokeAttr}/>`);
    }
    // +Z face (top)
    if (!map.has(`${x},${y},${z + 1}`)) {
      const pts = `${pt(x, y, z + 1)} ${pt(x + 1, y, z + 1)} ${pt(x + 1, y + 1, z + 1)} ${pt(x, y + 1, z + 1)}`;
      polys.push(`<polygon points="${pts}" fill="${pal.top}"${strokeAttr}/>`);
    }
  }

  const extra = typeof extraMarkup === 'function' ? extraMarkup(pt) : '';
  return `<svg viewBox="0 0 ${size} ${size}" fill="none" aria-hidden="true">${polys.join('')}${extra}</svg>`;
};

/**
 * Helper to extrude a 2D pixel grid (array of strings from top row to bottom row)
 * into a 3D stepped voxel sprite in the X-Z plane with Y thickness.
 */
const extrudeSpriteVoxels = (rows, paletteMap, depth = 2) => {
  const voxels = [];
  const h = rows.length;
  for (let r = 0; r < h; r++) {
    const row = rows[r];
    const z = h - 1 - r;
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const pal = paletteMap[ch];
      if (!pal) continue;
      for (let y = 0; y < depth; y++) {
        voxels.push({ x, y, z, p: y === 0 ? 'dark' : pal });
      }
    }
  }
  return voxels;
};

const buildComputerProp = () => {
  const voxels = [];
  const addBox = (x0, x1, y0, y1, z0, z1, p) => {
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        for (let z = z0; z <= z1; z++) {
          voxels.push({ x, y, z, p });
        }
      }
    }
  };

  // Monitor base & neck
  addBox(3, 6, 3, 6, 0, 0, 'bone');
  addBox(4, 5, 4, 5, 1, 1, 'bone');

  // CRT rear tapered housing
  addBox(1, 2, 2, 7, 3, 8, 'bone');
  addBox(3, 6, 1, 8, 2, 9, 'bone');

  // Recessed dark CRT screen (+X face at x=6)
  for (let y = 2; y <= 7; y++) {
    for (let z = 3; z <= 8; z++) {
      const idx = voxels.findIndex((v) => v.x === 6 && v.y === y && v.z === z);
      if (idx !== -1) voxels.splice(idx, 1);
      // Dark screen backdrop at x=5
      const inner = voxels.find((v) => v.x === 5 && v.y === y && v.z === z);
      if (inner) inner.p = 'obsidian';
    }
  }

  // Keyboard in front (+X side of monitor)
  addBox(8, 10, 2, 8, 0, 0, 'bone');
  // Keyboard keycaps row
  for (let y = 3; y <= 7; y++) {
    voxels.push({ x: 9, y, z: 1, p: y === 5 ? 'boneSoft' : 'dark' });
  }

  // Retro mouse beside keyboard (-y side)
  addBox(8, 9, -1, 0, 0, 0, 'boneSoft');

  // Projected lime `</>` pixel code on the recessed x=6 screen plane (safe inside y=2..7, z=3..8)
  const extraMarkup = (pt) => {
    const quad = (y0, z0, y1, z1, fill) =>
      `<polygon points="${pt(6.02, y0, z0)} ${pt(6.02, y1, z0)} ${pt(6.02, y1, z1)} ${pt(6.02, y0, z1)}" fill="${fill}"/>`;
    // On +X face, increasing y moves visually left; increasing z moves up.
    const blocks = [
      // '<' (left side of screen: y=5.7..6.6, z=4.6..7.4)
      [6.1, 5.75, 6.55, 6.25],
      [5.75, 6.25, 6.2, 6.75],
      [5.75, 5.25, 6.2, 5.75],
      [5.4, 6.75, 5.85, 7.25],
      [5.4, 4.75, 5.85, 5.25],
      // '/' (center: y=4.2..5.0, z=4.7..7.3)
      [4.8, 4.75, 5.15, 5.35],
      [4.6, 5.35, 4.95, 5.95],
      [4.4, 5.95, 4.75, 6.55],
      [4.2, 6.55, 4.55, 7.15],
      // '>' (right side: y=2.6..3.8, z=4.6..7.4)
      [2.65, 5.75, 3.1, 6.25],
      [3.0, 6.25, 3.45, 6.75],
      [3.0, 5.25, 3.45, 5.75],
      [3.35, 6.75, 3.8, 7.25],
      [3.35, 4.75, 3.8, 5.25],
    ];
    return blocks.map(([y0, z0, y1, z1]) => quad(y0, z0, y1, z1, '#c7ff3e')).join('');
  };

  return renderIsoVoxelMesh(voxels, {
    vx: [1, 0.54],
    vy: [-1, 0.54],
    vz: [0, -1.14],
    pad: 11,
    strokeWidth: 0.45,
    extraMarkup,
  });
};

const buildCodeProp = () => {
  // Flat isometric `</>` voxel glyph lying in X-Y plane, z=0
  const sym = [
    '...##........##...##....',
    '..##........##.....##...',
    '.##........##.......##..',
    '##........##.........##.',
    '.##......##.........##..',
    '..##....##.........##...',
    '...##..##.........##....',
  ];
  const voxels = [];
  for (let y = 0; y < sym.length; y++) {
    const row = sym[y];
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '#') {
        const alt = (x + y) % 2 === 0;
        voxels.push({ x, y, z: 0, p: alt ? 'limeFlat' : 'limeSoft' });
      }
    }
  }
  return renderIsoVoxelMesh(voxels, {
    vx: [1, 0.55],
    vy: [-1, 0.55],
    vz: [0, -1.2],
    pad: 12,
    strokeWidth: 0.5,
  });
};

const buildCursorProp = () => {
  const rows = [
    '##..........',
    '#L#.........',
    '#LL#........',
    '#LLL#.......',
    '#LLLL#......',
    '#LLLLL#.....',
    '#LLLLLL#....',
    '#LLLLLLL#...',
    '#LLLLLLLL#..',
    '#LLLLL####..',
    '#LL#LL#.....',
    '#L#.#LL#....',
    '##..#LL#....',
    '.....#LL#...',
    '.....####...',
  ];
  const voxels = extrudeSpriteVoxels(rows, { '#': 'dark', L: 'lime' }, 2);
  return renderIsoVoxelMesh(voxels, {
    vx: [1.0, 0.2],
    vy: [-0.48, 0.4],
    vz: [-0.12, -1.04],
    pad: 12,
    strokeWidth: 0.45,
  });
};

const buildSparkleProp = () => {
  const rows = [
    '......#......',
    '.....#B#.....',
    '.....#B#.....',
    '....#BBB#....',
    '...#BBLBB#...',
    '.##BBLLLBB##.',
    '#BBBLLLLLBBB#',
    '.##BBLLLBB##.',
    '...#BBLBB#...',
    '....#BBB#....',
    '.....#B#.....',
    '.....#B#.....',
    '......#......',
  ];
  const voxels = extrudeSpriteVoxels(rows, { '#': 'dark', B: 'boneSoft', L: 'lime' }, 2);
  return renderIsoVoxelMesh(voxels, {
    vx: [1.0, 0.18],
    vy: [-0.45, 0.38],
    vz: [-0.14, -1.02],
    pad: 12,
    strokeWidth: 0.45,
  });
};

const buildBoltProp = () => {
  const rows = [
    '.....#####',
    '....#LLLL#',
    '...#LLLL#.',
    '..#LLLL#..',
    '.#LLLL#...',
    '#LLLLL####',
    '#LLLLLLLL#',
    '####LLLL#.',
    '...#LLL#..',
    '..#LLL#...',
    '.#LLL#....',
    '.#LL#.....',
    '#LL#......',
    '#L#.......',
    '##........',
  ];
  const voxels = extrudeSpriteVoxels(rows, { '#': 'dark', L: 'lime' }, 2);
  return renderIsoVoxelMesh(voxels, {
    vx: [1.0, 0.18],
    vy: [0.46, 0.34],
    vz: [0.1, -1.05],
    pad: 11,
    strokeWidth: 0.45,
  });
};

const buildCoffeeProp = () => {
  const voxels = [];
  // Mug cylinder (x: 1..6, y: 1..6, z: 0..6) with clipped corners for cylindrical silhouette
  for (let z = 0; z <= 6; z++) {
    for (let x = 1; x <= 6; x++) {
      for (let y = 1; y <= 6; y++) {
        const corner = (x === 1 || x === 6) && (y === 1 || y === 6);
        if (corner) continue;
        const isInterior = x >= 2 && x <= 5 && y >= 2 && y <= 5;
        if (z === 6 && isInterior) continue; // open rim
        if (z === 5 && isInterior) {
          voxels.push({ x, y, z, p: 'coffee' });
        } else {
          voxels.push({ x, y, z, p: 'bone' });
        }
      }
    }
  }

  // Dark C-handle on -Y side (y = -1..0, x = 3..4, z = 1..5)
  for (let z = 1; z <= 5; z++) {
    voxels.push({ x: 3, y: -1, z, p: 'dark' });
    voxels.push({ x: 4, y: -1, z, p: 'dark' });
    if (z === 1 || z === 5) {
      voxels.push({ x: 3, y: 0, z, p: 'dark' });
      voxels.push({ x: 4, y: 0, z, p: 'dark' });
    }
  }

  // Curly pixel steam plume rising above coffee (z = 8..15)
  const steamPts = [
    [3, 3, 8],
    [4, 3, 9],
    [4, 2, 10],
    [5, 2, 11],
    [5, 3, 12],
    [4, 4, 13],
    [3, 4, 13],
    [2, 4, 12],
    [2, 3, 11],
    [3, 2, 14],
    [4, 2, 15],
  ];
  for (const [x, y, z] of steamPts) {
    voxels.push({ x, y, z, p: 'dark' });
  }

  return renderIsoVoxelMesh(voxels, {
    vx: [1, 0.54],
    vy: [-1, 0.54],
    vz: [0, -1.1],
    pad: 10,
    strokeWidth: 0.45,
  });
};

const buildHeartProp = () => {
  const rows = [
    '.###...###.',
    '#LLL#.#LLL#',
    '#LLLL#LLLL#',
    '#LLLLLLLLL#',
    '#LLLLLLLLL#',
    '.#LLLLLLL#.',
    '..#LLLLL#..',
    '...#LLL#...',
    '....#L#....',
    '.....#.....',
  ];
  const voxels = extrudeSpriteVoxels(rows, { '#': 'dark', L: 'lime' }, 2);
  return renderIsoVoxelMesh(voxels, {
    vx: [1.0, 0.2],
    vy: [-0.46, 0.38],
    vz: [-0.1, -1.04],
    pad: 12,
    strokeWidth: 0.45,
  });
};

const buildRocketProp = () => {
  const voxels = [];
  const add = (x, y, z, p) => voxels.push({ x, y, z, p });

  // Exhaust flame (amber + lime hot core) z = 0..2
  add(3, 3, 0, 'amber');
  add(3, 3, 1, 'amber');
  add(2, 3, 1, 'amber');
  add(3, 2, 1, 'amber');
  add(4, 3, 1, 'amber');
  add(3, 4, 1, 'amber');
  add(3, 3, 2, 'lime');
  add(2, 3, 2, 'amber');
  add(4, 3, 2, 'amber');
  add(3, 2, 2, 'amber');
  add(3, 4, 2, 'amber');

  // Dark engine nozzle collar z = 3
  for (let x = 2; x <= 4; x++) {
    for (let y = 2; y <= 4; y++) {
      add(x, y, 3, 'dark');
    }
  }

  // Bone fuselage z = 4..10 (3x3 core + front accents)
  for (let z = 4; z <= 10; z++) {
    for (let x = 2; x <= 4; x++) {
      for (let y = 2; y <= 4; y++) {
        // Porthole window facing +X/+Y front at z = 7..8
        if (x === 4 && y === 3 && (z === 7 || z === 8)) {
          add(x, y, z, z === 8 ? 'lime' : 'dark');
        } else if (x === 3 && y === 4 && (z === 7 || z === 8)) {
          add(x, y, z, z === 8 ? 'lime' : 'dark');
        } else if (z === 4) {
          add(x, y, z, 'dark');
        } else {
          add(x, y, z, 'bone');
        }
      }
    }
  }

  // Swept-back lavender side fins (z = 4..6)
  for (const [fx, fy] of [
    [1, 3],
    [0, 3],
    [5, 3],
    [6, 3],
    [3, 1],
    [3, 0],
    [3, 5],
    [3, 6],
  ]) {
    add(fx, fy, 4, 'lavender');
    add(fx, fy, 5, 'lavender');
    if (fx === 1 || fx === 5 || fy === 1 || fy === 5) {
      add(fx, fy, 6, 'lavender');
    }
  }

  // Lavender stepped nose cone z = 11..13
  for (let x = 2; x <= 4; x++) {
    for (let y = 2; y <= 4; y++) {
      if ((x === 2 || x === 4) && (y === 2 || y === 4)) continue;
      add(x, y, 11, 'lavender');
    }
  }
  add(3, 3, 12, 'lavender');
  add(3, 3, 13, 'lavender');

  return renderIsoVoxelMesh(voxels, {
    vx: [1, 0.52],
    vy: [-1, 0.52],
    vz: [0, -1.06],
    pad: 10,
    strokeWidth: 0.45,
  });
};

const VOXEL_PROPS = {
  computer: buildComputerProp(),
  code: buildCodeProp(),
  cursor: buildCursorProp(),
  sparkle: buildSparkleProp(),
  bolt: buildBoltProp(),
  coffee: buildCoffeeProp(),
  heart: buildHeartProp(),
  rocket: buildRocketProp(),
};

/**
 * Renders an isometric 3D SVG voxel prop for `#statement` parallax depth layers.
 * Valid names: computer | code | cursor | sparkle | bolt | coffee | heart | rocket
 */
export const renderVoxelProp = (name) => VOXEL_PROPS[name] || VOXEL_PROPS.sparkle;

