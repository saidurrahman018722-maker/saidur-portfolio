# saidur.dev — Portfolio Website

Personal engineering portfolio for **Saidur Rahman** (`saidur.dev`), designed with a high-contrast dark charcoal (`#10110f`), warm bone (`#f2f0e8`), and electric acid-lime (`#c7ff3e`) editorial system inspired by `jab.dev`.

Built with **zero external frameworks** — pure semantic HTML5, modular Vanilla CSS, ES6 JavaScript modules, History API routing, and a zero-dependency Node.js static/SPA server.

## Run Locally

```bash
npm run dev
```

Starts the server at `http://localhost:4173`.

## Project Structure

```text
portfolio/
├── index.html                 # HTML shell, font imports, rails, overlays
├── server.mjs                 # Zero-dependency Node HTTP + SPA fallback server
├── vercel.json                # Clean-route SPA rewrite config for Vercel
├── assets/                    # Generated 3D character art & UI mockups (PNG)
├── css/
│   ├── tokens.css             # Palette, typography, spacing & sticky-safe reset
│   ├── layout.css             # Architectural rails, + crosshairs, header, footer, overlays
│   ├── components.css         # Pills, glyph headings, stamps, marquees, filters, rows, diagrams
│   └── pages.css              # Route-specific layouts & responsive breakpoints
└── js/
    ├── main.js                # Entrypoint & global SPA link interception
    ├── router.js              # History API router, curtain transition, reveal observer
    ├── data/
    │   ├── profile.js         # Name, bio, email, GitHub, stats, timeline, toolbox
    │   ├── capabilities.js    # 6 interactive capability tiles
    │   ├── projects.js        # All 10 portfolio case studies & categories
    │   └── labs.js            # Open-source lab blueprints
    ├── components/
    │   ├── glyphs.js          # Inline geometric SVGs & glyph-substituted headings
    │   ├── visuals.js         # Image covers, dotted-matrix architecture visuals & lab previews
    │   ├── header.js          # Pill-morphing header, avatar tilt modal, full-screen menu
    │   ├── footer.js          # Contact footer, copy-email clipboard toast, back-to-top
    │   └── lightbox.js        # Keyboard-navigable full-screen slide viewer
    └── views/
        ├── home.js            # 11-section homepage with kinetic scroll statement
        ├── work.js            # Filterable 2-column archive (/work)
        ├── caseStudy.js       # Full case study layout (/work/:slug)
        ├── capabilities.js    # Detailed capability list (/capabilities)
        ├── about.js           # Story, timeline & toolbox (/about)
        ├── labs.js            # Open-source labs overview & detail (/labs, /labs/:slug)
        └── inquire.js         # 4-step interactive intake wizard (/inquire)
```

## How to Add a New Project

Open `js/data/projects.js` and append a new object to the `PROJECTS` array with:
- `slug`, `index`, `title`, `glyphTitle`, `subtitle`, `year`
- `live` (`true`/`false`), `liveUrl`, `repoUrl`, `categories`
- `cover` (`{ type: 'image', src: '/assets/...' }` or `{ type: 'arch', variant: '...' }`)
- `summary`, `problem`, `solutionIntro`, `solutions` (6 alternating cards), `tech`, `slides`, `related`

Category filter counts, homepage marquee cards, index rows, `/work` archive cards, and `/work/:slug` case study pages all update automatically.

## Deploying

- **Vercel:** Connect the repo — `vercel.json` is already configured with SPA rewrites.
- **Netlify / Cloudflare Pages:** Publish the root directory with a `/* -> /index.html 200` rewrite.
- **Node / Railway / Render:** Run `npm start`.
