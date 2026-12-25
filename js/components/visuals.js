import { escapeHtml } from './glyphs.js';

/**
 * Renders either a generated high-res UI mockup image or a crisp dotted-matrix
 * architectural diagram card (so backend/Kafka/ledger projects and carousel
 * slides look equally bespoke and intentional).
 */
export const renderArchVisual = (variant = 'kafka-mesh') => {
  switch (variant) {
    case 'kafka-mesh':
      return `
        <div class="arch-visual arch-visual--emerald">
          <div class="arch-visual__top">
            <span class="arch-badge arch-badge--lime">● KAFKA MESH</span>
            <span class="arch-badge">6 Services · Pub/Sub</span>
          </div>
          <div class="arch-nodes">
            <div class="arch-node">
              <div class="arch-node__k">Producer</div>
              <div class="arch-node__v">order-service</div>
            </div>
            <div class="arch-node arch-node--accent">
              <div class="arch-node__k">Processor</div>
              <div class="arch-node__v">payment-service</div>
            </div>
            <div class="arch-node">
              <div class="arch-node__k">Consumer</div>
              <div class="arch-node__v">inventory-service</div>
            </div>
          </div>
          <div class="arch-bus">topic://order.created · payment.settled · stock.updated</div>
          <div class="arch-nodes">
            <div class="arch-node">
              <div class="arch-node__k">Directory</div>
              <div class="arch-node__v">user-service</div>
            </div>
            <div class="arch-node">
              <div class="arch-node__k">Worker</div>
              <div class="arch-node__v">email-service</div>
            </div>
            <div class="arch-node">
              <div class="arch-node__k">Stream</div>
              <div class="arch-node__v">analytics-service</div>
            </div>
          </div>
          <div class="arch-foot">
            <span>Node.js · TypeScript · PL/pgSQL</span>
            <span>Decoupled Event Bus</span>
          </div>
        </div>
      `;

    case 'ledger-schema':
      return `
        <div class="arch-visual arch-visual--slate">
          <div class="arch-visual__top">
            <span class="arch-badge arch-badge--lime">● BANKING API</span>
            <span class="arch-badge">Prisma 7 · PostgreSQL</span>
          </div>
          <div class="arch-code"><span class="cm">// atomic ledger write with Zod guardrail</span>
<span class="kw">const</span> tx = <span class="kw">await</span> prisma.$transaction(<span class="kw">async</span> (db) =&gt; {
  <span class="kw">await</span> db.account.update({ where: { id: from }, data: { bal: { decrement: <span class="num">amt</span> } } });
  <span class="kw">await</span> db.account.update({ where: { id: to },   data: { bal: { increment: <span class="num">amt</span> } } });
  <span class="kw">return</span> db.ledgerEntry.create({ data: { from, to, amount: <span class="num">amt</span>, status: <span class="str">"SETTLED"</span> } });
});</div>
          <div class="arch-nodes">
            <div class="arch-node">
              <div class="arch-node__k">Auth</div>
              <div class="arch-node__v">JWT + Cookie</div>
            </div>
            <div class="arch-node arch-node--accent">
              <div class="arch-node__k">Validation</div>
              <div class="arch-node__v">Zod Schemas</div>
            </div>
            <div class="arch-node">
              <div class="arch-node__k">Jobs</div>
              <div class="arch-node__v">node-cron + Mail</div>
            </div>
          </div>
          <div class="arch-foot">
            <span>Express 5 · @prisma/adapter-pg</span>
            <span>ACID Consistency</span>
          </div>
        </div>
      `;

    case 'movie-api':
      return `
        <div class="arch-visual">
          <div class="arch-visual__top">
            <span class="arch-badge arch-badge--lime">● REST API</span>
            <span class="arch-badge">TypeScript · Zod</span>
          </div>
          <div class="arch-code"><span class="kw">POST</span>   /api/auth/register    <span class="cm">// bcrypt + JWT</span>
<span class="kw">GET</span>    /api/movies           <span class="cm">// seeded catalog</span>
<span class="kw">POST</span>   /api/watchlist        <span class="cm">// Zod verified</span>
<span class="kw">PATCH</span>  /api/watchlist/:id    <span class="cm">// rating / status</span>
<span class="kw">DELETE</span> /api/watchlist/:id    <span class="cm">// owner guard</span></div>
          <div class="arch-nodes">
            <div class="arch-node">
              <div class="arch-node__k">Runtime</div>
              <div class="arch-node__v">Express 5 ESM</div>
            </div>
            <div class="arch-node arch-node--accent">
              <div class="arch-node__k">ORM</div>
              <div class="arch-node__v">Prisma 7 + PG</div>
            </div>
            <div class="arch-node">
              <div class="arch-node__k">Bootstrap</div>
              <div class="arch-node__v">seed:movies</div>
            </div>
          </div>
          <div class="arch-foot">
            <span>Movie Watchlist Backend</span>
            <span>Strict Request Contracts</span>
          </div>
        </div>
      `;

    case 'agency-layout':
      return `
        <div class="arch-visual arch-visual--slate">
          <div class="arch-visual__top">
            <span class="arch-badge arch-badge--lime">● STUDIO UI</span>
            <span class="arch-badge">React 19 · Vite 7</span>
          </div>
          <div class="lab-window">
            <div class="lab-panel">
              <div>
                <div class="arch-node__k" style="color:#4c5a26">Agency Experience</div>
                <div class="lab-panel__title">Modular editorial sections built for fast conversion</div>
                <div class="lab-panel__lines">
                  <div class="lab-panel__bar lab-panel__bar--lime"></div>
                  <div class="lab-panel__bar"></div>
                  <div class="lab-panel__bar lab-panel__bar--short"></div>
                </div>
              </div>
              <div class="arch-node__k" style="color:#10110f">Desktop · 1440px Fluid Grid</div>
            </div>
            <div class="lab-panel lab-panel--dark">
              <div>
                <div class="arch-node__k" style="color:#c7ff3e">Mobile View</div>
                <div class="lab-panel__title">Zero shift responsive stack</div>
                <div class="lab-panel__lines">
                  <div class="lab-panel__bar lab-panel__bar--lime"></div>
                  <div class="lab-panel__bar"></div>
                </div>
              </div>
              <div class="arch-node__k">390px Ready</div>
            </div>
          </div>
          <div class="arch-foot" style="margin-top:12px">
            <span>ESLint · Fast Refresh · Modular CSS</span>
            <span>Agency-App</span>
          </div>
        </div>
      `;

    case 'chatwave-topology':
      return `
        <div class="arch-visual arch-visual--emerald">
          <div class="arch-visual__top">
            <span class="arch-badge arch-badge--lime">● CHATWAVE ARCH</span>
            <span class="arch-badge">Gateway + 4 Services</span>
          </div>
          <div class="arch-bus">React + Zustand → API Gateway (Redis Rate Limiter)</div>
          <div class="arch-nodes">
            <div class="arch-node">
              <div class="arch-node__k">OTP + JWT</div>
              <div class="arch-node__v">Auth Service</div>
            </div>
            <div class="arch-node">
              <div class="arch-node__k">Directory</div>
              <div class="arch-node__v">Contact Service</div>
            </div>
            <div class="arch-node">
              <div class="arch-node__k">Rooms</div>
              <div class="arch-node__v">Conversation</div>
            </div>
          </div>
          <div class="arch-nodes">
            <div class="arch-node arch-node--accent">
              <div class="arch-node__k">Socket.IO Live</div>
              <div class="arch-node__v">Message Service</div>
            </div>
            <div class="arch-node">
              <div class="arch-node__k">Replication</div>
              <div class="arch-node__v">Apache Kafka</div>
            </div>
            <div class="arch-node">
              <div class="arch-node__k">State + Presence</div>
              <div class="arch-node__v">Postgres + Redis</div>
            </div>
          </div>
          <div class="arch-foot">
            <span>Horizontal WS Scaling Pattern</span>
            <span>REST History + Live Events</span>
          </div>
        </div>
      `;

    case 'chatwave-schema':
      return `
        <div class="arch-visual">
          <div class="arch-visual__top">
            <span class="arch-badge arch-badge--lime">● DATA MODEL</span>
            <span class="arch-badge">PostgreSQL + Prisma</span>
          </div>
          <div class="arch-code"><span class="kw">enum</span> MessageStatus { <span class="str">SENT</span>, <span class="str">DELIVERED</span>, <span class="str">READ</span> }
<span class="kw">model</span> User         { id, email @unique, lastSeen }
<span class="kw">model</span> Otp          { userId, hashedOtp, expiresAt }
<span class="kw">model</span> Contact      { ownerId, userId }
<span class="kw">model</span> Conversation { id, isGroup: Boolean }
<span class="kw">model</span> Message      { senderId, receiverId, text, status }</div>
          <div class="arch-foot">
            <span>Group-ready Conversation Schema</span>
            <span>S3-Ready Media URL Field</span>
          </div>
        </div>
      `;

    case 'nightwatch-pipeline':
      return `
        <div class="arch-visual arch-visual--slate">
          <div class="arch-visual__top">
            <span class="arch-badge arch-badge--lime">● RULE ENGINE</span>
            <span class="arch-badge">node:20-slim</span>
          </div>
          <div class="arch-bus">Incoming Tx → Express 5 → Rule Evaluator → Risk Decision</div>
          <div class="arch-nodes">
            <div class="arch-node">
              <div class="arch-node__k">Entrypoint</div>
              <div class="arch-node__v">src/index.js</div>
            </div>
            <div class="arch-node arch-node--accent">
              <div class="arch-node__k">Validation</div>
              <div class="arch-node__v">Low-Latency Rules</div>
            </div>
            <div class="arch-node">
              <div class="arch-node__k">Container</div>
              <div class="arch-node__v">Dockerfile (Slim)</div>
            </div>
          </div>
          <div class="arch-foot">
            <span>Byte City AI Hackathon (RUET 2K27)</span>
            <span>Railway Deployment Ready</span>
          </div>
        </div>
      `;

    case 'nightwatch-tests':
      return `
        <div class="arch-visual">
          <div class="arch-visual__top">
            <span class="arch-badge arch-badge--lime">● TEST SUITE</span>
            <span class="arch-badge">Functional + Stress</span>
          </div>
          <div class="arch-code"><span class="cm"># Run full rule &amp; load verification</span>
$ npm test
  → node tests/run_tests.js
  → node tests/stress_test.js

<span class="cm"># Stress-only concurrent benchmark</span>
$ npm run test:stress</div>
          <div class="arch-foot">
            <span>Zero External Test Framework Overhead</span>
            <span>.dockerignore Secrets Guard</span>
          </div>
        </div>
      `;

    case 'ml-pipeline':
      return `
        <div class="arch-visual arch-visual--emerald">
          <div class="arch-visual__top">
            <span class="arch-badge arch-badge--lime">● ML SERVICE</span>
            <span class="arch-badge">3-Tier Architecture</span>
          </div>
          <div class="arch-nodes">
            <div class="arch-node">
              <div class="arch-node__k">Tier 01 · Vercel</div>
              <div class="arch-node__v">React + Dropzone</div>
            </div>
            <div class="arch-node arch-node--accent">
              <div class="arch-node__k">Tier 02 · API</div>
              <div class="arch-node__v">backend/ Proxy</div>
            </div>
            <div class="arch-node">
              <div class="arch-node__k">Tier 03 · Docker</div>
              <div class="arch-node__v">PyTorch ml_service</div>
            </div>
          </div>
          <div class="arch-bus">Upload Image → Inference → Confidence Scores → User Feedback Loop</div>
          <div class="arch-foot">
            <span>Isolated Python Runtime</span>
            <span>render.yaml Blueprint</span>
          </div>
        </div>
      `;

    case 'deploy-stack':
      return `
        <div class="arch-visual arch-visual--slate">
          <div class="arch-visual__top">
            <span class="arch-badge arch-badge--lime">● DEPLOYMENT</span>
            <span class="arch-badge">CI-Ready Config</span>
          </div>
          <div class="arch-code"><span class="kw">frontend/</span>    → Vercel static edge CDN
<span class="kw">backend/</span>     → Render Node web service
<span class="kw">ml_service/</span>  → Dockerfile Python container
<span class="kw">render.yaml</span>  → Reproducible multi-service spec</div>
          <div class="arch-foot">
            <span>Zero Cold-Path Bundling</span>
            <span>Public Live Demo</span>
          </div>
        </div>
      `;

    case 'shopnest-api':
      return `
        <div class="arch-visual">
          <div class="arch-visual__top">
            <span class="arch-badge arch-badge--lime">● CHECKOUT FLOW</span>
            <span class="arch-badge">Stripe + Razorpay</span>
          </div>
          <div class="arch-nodes">
            <div class="arch-node">
              <div class="arch-node__k">Media</div>
              <div class="arch-node__v">Multer → Cloudinary</div>
            </div>
            <div class="arch-node arch-node--accent">
              <div class="arch-node__k">Payments</div>
              <div class="arch-node__v">Stripe &amp; Razorpay</div>
            </div>
            <div class="arch-node">
              <div class="arch-node__k">Seeding</div>
              <div class="arch-node__v">Faker + Prisma 7</div>
            </div>
          </div>
          <div class="arch-code"><span class="kw">middlewares</span>: Zod · JWT cookie-parser · CORS
<span class="kw">notifications</span>: Nodemailer order confirmation</div>
          <div class="arch-foot">
            <span>SHOPNEST Backend API</span>
            <span>PostgreSQL Adapter PG</span>
          </div>
        </div>
      `;

    default:
      return `<div class="arch-visual"><div class="arch-badge arch-badge--lime">● ${escapeHtml(variant)}</div></div>`;
  }
};

export const renderCover = (cover, alt = '') => {
  if (cover.type === 'image') {
    return `<img src="${escapeHtml(cover.src)}" alt="${escapeHtml(cover.alt || alt)}" decoding="async" />`;
  }
  return renderArchVisual(cover.variant);
};

export const renderLabPreview = (lab) => {
  if (lab.variant === 'python') {
    return `
      <div class="lab-visual">
        <div class="arch-visual__top">
          <span class="status-pill"><span class="status-dot"></span>${escapeHtml(lab.status)}</span>
          <span class="arch-badge arch-badge--lime">${escapeHtml(lab.id)}</span>
        </div>
        <div class="lab-window">
          <div class="lab-panel">
            <div>
              <div class="arch-node__k" style="color:#4c5a26">ml_model/</div>
              <div class="lab-panel__title">Experiments &amp; model training sandbox</div>
              <div class="lab-panel__lines">
                <div class="lab-panel__bar lab-panel__bar--lime"></div>
                <div class="lab-panel__bar"></div>
                <div class="lab-panel__bar lab-panel__bar--short"></div>
              </div>
            </div>
            <div class="arch-node__k" style="color:#10110f">Python · AI Prototypes</div>
          </div>
          <div class="lab-panel lab-panel--dark">
            <div>
              <div class="arch-node__k" style="color:#c7ff3e">projects/</div>
              <div class="lab-panel__title">Starter AI builds &amp; scripts</div>
              <div class="lab-panel__lines">
                <div class="lab-panel__bar lab-panel__bar--lime"></div>
                <div class="lab-panel__bar"></div>
              </div>
            </div>
            <div class="arch-node__k">Fork ready</div>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="lab-visual">
      <div class="arch-visual__top">
        <span class="status-pill"><span class="status-dot"></span>${escapeHtml(lab.status)}</span>
        <span class="arch-badge arch-badge--lime">${escapeHtml(lab.id)}</span>
      </div>
      <div class="lab-window">
        <div class="lab-panel">
          <div>
            <div class="arch-node__k" style="color:#4c5a26">kafka/</div>
            <div class="lab-panel__title">6-Service Event-Driven Commerce Mesh</div>
            <div class="lab-panel__lines">
              <div class="lab-panel__bar lab-panel__bar--lime"></div>
              <div class="lab-panel__bar"></div>
              <div class="lab-panel__bar lab-panel__bar--short"></div>
            </div>
          </div>
          <div class="arch-node__k" style="color:#10110f">order · payment · inventory</div>
        </div>
        <div class="lab-panel lab-panel--dark">
          <div>
            <div class="arch-node__k" style="color:#c7ff3e">consumers/</div>
            <div class="lab-panel__title">email · user · analytics</div>
            <div class="lab-panel__lines">
              <div class="lab-panel__bar lab-panel__bar--lime"></div>
              <div class="lab-panel__bar"></div>
            </div>
          </div>
          <div class="arch-node__k">PL/pgSQL + TS</div>
        </div>
      </div>
    </div>
  `;
};
