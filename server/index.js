/**
 * server/index.js — RE:JOIN AI backend
 *
 * Minimal Express server used to:
 *   1. Provide a stable /api surface for the React frontend.
 *   2. Act as the endpoint for the Cloudflare Tunnel (hackathon demo).
 *
 * HOW TO ADD LLM ROUTES:
 *   Add POST /api/receptionist, /api/rejoin-ask, etc. here.
 *   Load API keys via process.env.ANTHROPIC_API_KEY — never hardcode them.
 *
 * Start:  node server/index.js
 * Or:     npm run server
 */

import express  from 'express';
import cors     from 'cors';

const app  = express();
const PORT = process.env.PORT || 3001;

/* ─── CORS ────────────────────────────────────────────────
   CORS_ORIGIN env var: comma-separated origins, or '*' for all.
   Defaults to '*' so the tunnel URL is always accepted without
   needing to restart the server.
   ───────────────────────────────────────────────────────── */
const rawOrigins = (process.env.CORS_ORIGIN || '*').split(',').map(s => s.trim());
const allowAll   = rawOrigins.includes('*');

app.use(
  cors({
    origin: allowAll
      ? true  // reflect any origin (suitable for open hackathon demo)
      : (origin, cb) => {
          if (!origin || rawOrigins.includes(origin)) return cb(null, true);
          cb(new Error(`CORS: origin not permitted — ${origin}`));
        },
    methods:      ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials:  !allowAll,
  })
);

app.use(express.json({ limit: '1mb' }));

/* ─── Routes ──────────────────────────────────────────── */

/** Health check — used by Cloudflare Tunnel health probes and integration tests */
app.get('/api/health', (_req, res) => {
  res.json({
    status:    'ok',
    service:   'rejoin-ai',
    version:   '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

/** Root — quick confirmation that the server is reachable */
app.get('/', (_req, res) => {
  res.json({ message: 'RE:JOIN AI backend — see /api/health' });
});

/* ─── 404 ─────────────────────────────────────────────── */
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

/* ─── Start ───────────────────────────────────────────── */
app.listen(PORT, () => {
  console.log('\n◈ RE:JOIN AI — backend ready');
  console.log(`  Local  : http://localhost:${PORT}`);
  console.log(`  Health : http://localhost:${PORT}/api/health`);
  console.log(`  CORS   : ${allowAll ? '* (all origins)' : rawOrigins.join(', ')}`);
  console.log('\nTo expose via Cloudflare Tunnel:');
  console.log(`  npx cloudflared tunnel --url http://localhost:${PORT}\n`);
});
