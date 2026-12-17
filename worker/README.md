# RE:JOIN AI — Cloudflare Worker Backend

Cloudflare Workers AI backend for **RE:JOIN AI – The Dunder Mifflinverse** (Checkpoint 2).

---

## 1. Project Structure

```text
worker/
  wrangler.toml             # Worker config, [ai] binding, vars, production env
  package.json              # Scripts (dev, deploy, tail, models, test) + Wrangler
  .gitignore                # Excludes node_modules/, .wrangler/, .dev.vars
  .dev.vars.example         # Template for local dev variables
  README.md                 # This guide
  knowledge/
    alex.json               # Office rooms, colleagues, schedule, facilities
    maya.json               # Project checkpoints, Q4 sales, decisions, tasks
    ryan.json               # HR policies, onboarding, benefits, forms
    zara.json               # IT support, WiFi, equipment, VPN, troubleshooting
    sam-meeting.json        # Sample sales meeting transcript (mtg-2026-12-15-sales-weekly)
  src/
    index.js                # Fetch handler, HTTP method checks, route dispatch, CORS
    config.js               # Model default, history turns, token/size/timeout limits
    handlers/
      health.js             # GET /health (and /api/health)
      chat.js               # POST /api/chat (alex, maya, ryan, zara)
      meeting.js            # POST /api/meeting/{summarize,ask,transcript} (sam)
    roles/
      prompts.js            # Grounded system prompts + knowledge injection
    utils/
      ai.js                 # env.AI.run() wrapper, timeout (504), rate-limit (429), error mapping
      cors.js               # Preflight and fail-closed/allowlist CORS headers
      history.js            # Bounded (5-turn) in-memory Map keyed by role:conversationId
      validation.js         # JSON parsing, segment/interval/string validators, error helpers
  test/
    worker.test.mjs         # Automated Node test suite against Wrangler dry-run bundle
```

---

## 2. Prerequisites

- **Node.js** >= 18 (tested on Node v24.15.0)
- **npm** >= 9
- **Cloudflare account** (for `wrangler login`, `wrangler ai models list`, remote AI dev, and deployment)

---

## 3. Dependency Installation

```bash
cd worker
npm install
```

---

## 4. Local Development & Wrangler Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start local Worker server (`http://localhost:8787`) |
| `npx wrangler dev --local` | Run local Worker without remote Cloudflare login |
| `npx wrangler login` | Authenticate Wrangler CLI with your Cloudflare account |
| `npx wrangler whoami` | Check active Cloudflare account & auth status |
| `npm run models` | List Workers AI models available on your account |
| `npx wrangler deploy --dry-run` | Verify bundle build and bindings without deploying |
| `npm run deploy` | Deploy Worker to Cloudflare (`wrangler.toml` default env) |
| `npx wrangler deploy --env production` | Deploy Worker using `[env.production]` vars |
| `npm run tail` | Stream live logs from deployed Worker |
| `npm test` | Run automated Worker test suite |

---

## 5. Workers AI Binding & Model Configuration

- **Binding (`wrangler.toml`):**
  ```toml
  [ai]
  binding = "AI"
  ```
  Accessed in code via `env.AI.run(model, { messages, max_tokens, temperature })`. No API key is hardcoded or required in Worker code.
- **Configured Model:** `@cf/meta/llama-3.1-8b-instruct` (in `wrangler.toml` `[vars]` `AI_MODEL` and `src/config.js` `DEFAULT_AI_MODEL`).
- **Verify Before Deploying:**
  ```bash
  npx wrangler login
  npm run models
  ```
  If `@cf/meta/llama-3.1-8b-instruct` is unavailable on your account, update `AI_MODEL` in `wrangler.toml` and `DEFAULT_AI_MODEL` in `src/config.js`.

---

## 6. Environment Variables & Secret Management

### Non-Secret Variables (`wrangler.toml`)
- `ENVIRONMENT` (`"development"` / `"production"`)
- `ALLOWED_ORIGINS` (`"*"` for hackathon Quick Tunnel demos, or comma-separated allowed origins)
- `AI_MODEL` (`"@cf/meta/llama-3.1-8b-instruct"`)

### Local Dev & Production Secrets
- Copy `.dev.vars.example` to `.dev.vars` for local overrides (`.dev.vars` is gitignored — **never commit it**):
  ```bash
  cp .dev.vars.example .dev.vars
  ```
- For production secrets (such as restricting `ALLOWED_ORIGINS`), set secrets via Wrangler instead of committing them:
  ```bash
  npx wrangler secret put ALLOWED_ORIGINS
  ```
- Error responses and logs never echo `env`, credentials, or stack traces.

---

## 7. API Endpoints Summary

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Worker health, `ai_model`, and `ai_binding` status (also `/api/health`) |
| `POST` | `/api/chat` | Conversational AI for `alex`, `maya`, `ryan`, `zara` with bounded `conversationId` history |
| `POST` | `/api/meeting/summarize` | Sam: missed-interval summary, topics, decisions, action items & explicit owners |
| `POST` | `/api/meeting/ask` | Sam: transcript-grounded meeting Q&A |
| `POST` | `/api/meeting/transcript` | Sam: incremental single/batch segment ingestion per `meetingId` |

Full request/response schemas and `curl` examples: see [PERSON_04_API_INTEGRATION.md](../docs/PERSON_04_API_INTEGRATION.md).

---

## 8. Testing Instructions

Run the automated test suite (builds the Wrangler dry-run bundle and exercises all endpoints, roles, isolation, limits, CORS, and AI failure/rate-limit/timeout cases):

```bash
cd worker
npm test
```

Smoke-test the local HTTP server (`GET /health`, `POST /api/meeting/transcript`, etc.):

```bash
cd worker
npx wrangler dev --local --port 8787
# In another terminal:
curl http://localhost:8787/health
```

---

## 9. Troubleshooting

- **`npx wrangler whoami` says `Not logged in`:** Run `npx wrangler login` in `worker/` before running `npm run models`, remote AI inference, or `npm run deploy`.
- **Workers AI returns `503 ai_unavailable` locally:** `wrangler dev --local` does not execute live Cloudflare AI inference unless connected to an authenticated remote AI session (`wrangler dev`) or deployed.
- **CORS `403` on `OPTIONS` preflight:** Verify the request `Origin` is in `LOCAL_ORIGINS` (`localhost:5173`, `localhost:3001`, `127.0.0.1:5173`, `127.0.0.1:3001`) or listed in `ALLOWED_ORIGINS`.
- **`413 transcript_too_large`:** Keep `transcript` under `200` segments (`100` segments per `/api/meeting/transcript` batch) and `50,000` characters total.
- **History or meeting transcript reset:** Both stores are module-level in-memory `Map`s for this hackathon prototype and reset on Worker cold start.
