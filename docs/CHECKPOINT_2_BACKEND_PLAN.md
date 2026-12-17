# Checkpoint 2 Backend Plan — RE:JOIN AI

**Branch:** `feature/ai-experience`  
**Date:** December 17, 2026  
**Author:** Person 03 — AI Backend Development

---

## 1. Repository Inspection Findings

### 1.1 Project Structure

```
CERTIFIED-OVERTHINKERS/
  src/
    components/
      MemoryWall.jsx       ← Timeline viewer; data from meetingData.js (static)
      Receptionist.jsx     ← Chat panel; data from receptionistService.js (keyword engine)
      RejoinZone.jsx       ← Catch-up panel; data from rejoinData.js (keyword engine)
    data/
      meetingData.js       ← Full meeting record (participants, timeline, tasks, summary)
      rejoinData.js        ← Jim Halpert's slice: missed events, tasks, Ask-AI KB
    services/
      receptionistService.js ← Keyword-scoring engine + room/KB data (no AI calls)
  server/
    index.js               ← Express server: health check + CORS only (no AI routes)
  docs/
    CLOUDFLARE_SETUP.md    ← Cloudflare Tunnel docs (Checkpoint 1)
  package.json             ← React 19.3.1 + Vite 8.4.3 + Express 4.21.2
  vite.config.js           ← Vite proxy: /api → http://localhost:3001
  .env.example             ← PORT, CORS_ORIGIN, VITE_API_BASE_URL
```

### 1.2 How Each Panel Currently Receives Data

| Panel | Data source | AI? |
|---|---|---|
| MemoryWall | `meetingData.js` — imported directly | No — static render |
| Receptionist | `receptionistService.js` — `processQuery(query)` keyword scorer | No — keyword matching only |
| RejoinZone | `rejoinData.js` — `askAI(query)` keyword scorer | No — keyword matching only |

**Key observation:** `receptionistService.js` line 8 reads: *"Replace processQuery() with an async call to your API endpoint. Shape: processQuery(query, context?) → Promise<{ answer, navigateTo? }>"*. The upgrade path is already described in the existing code.

### 1.3 Existing Backend

`server/index.js` is a minimal Express server that:
- Returns `{ status: "ok" }` from `GET /api/health`
- Has CORS configured via `CORS_ORIGIN` env var
- Has **no AI routes**
- Acts as the tunnel target for Cloudflare Quick Tunnels

**There are no existing AI endpoints, Workers, or LLM integrations.**

### 1.4 Git History

```
cf9c2e0  feat(cloudflare): Cloudflare Tunnel integration
34ed783  feat(ai-experience): upgrade Receptionist + RejoinZone panels
1a77606  feat(ai-experience): add MemoryWall, Receptionist, RejoinZone panels
```

---

## 2. Proposed Cloudflare Workers Architecture

The AI backend is a **separate Cloudflare Workers project** in the `worker/` subdirectory. It is not embedded in the Express server. This keeps the tunnel-demo Express server intact and gives the AI backend its own deployment lifecycle.

```
Browser / Frontend (Vite :5173)
        │
        │ POST /api/chat
        │ POST /api/meeting/*
        ▼
┌────────────────────────────┐
│   Cloudflare Worker        │  worker.rejoin-ai.workers.dev
│   worker/src/index.js      │  (or localhost:8787 via wrangler dev)
│                            │
│   Routes:                  │
│   POST /api/chat           │ → Alex / Maya / Ryan / Zara
│   POST /api/meeting/*      │ → Sam (meeting intelligence)
│   GET  /health             │
└────────────────────────────┘
        │
        │ Workers AI binding (env.AI)
        ▼
┌────────────────────────────┐
│   Cloudflare Workers AI    │  @cf/meta/llama-3.1-8b-instruct
│   (Free tier — no key)     │  (verify: npx wrangler ai models list)
└────────────────────────────┘
```

**The Express server (`server/index.js`) is not modified.** It continues to serve as the Cloudflare Tunnel target for demos.

---

## 3. Worker Project Structure

```
worker/
  wrangler.toml             ← Workers config (AI binding, vars)
  package.json              ← { "devDependencies": { "wrangler": "^3" } }
  .gitignore                ← .dev.vars (secrets)
  .dev.vars.example         ← Template for local dev secrets
  README.md                 ← Worker setup + deployment guide
  knowledge/
    alex.json               ← Office rooms, colleagues, schedule, facilities
    maya.json               ← Project tasks, deadlines, Q4 status, decisions
    ryan.json               ← HR policies, onboarding, benefits, procedures
    zara.json               ← IT troubleshooting, software, equipment, WiFi
    sam-meeting.json        ← Sample meeting transcript (Dunder Mifflin sales meeting)
  src/
    index.js                ← Main fetch handler + router
    config.js               ← Model name, turn limits, constants
    handlers/
      health.js             ← GET /health
      chat.js               ← POST /api/chat (Alex, Maya, Ryan, Zara)
      meeting.js            ← POST /api/meeting/* (Sam)
    roles/
      prompts.js            ← System prompts for each AI colleague
    utils/
      cors.js               ← CORS preflight + header helpers
      history.js            ← Bounded in-memory conversation history
      validation.js         ← Request body validation helpers
```

---

## 4. AI Colleagues

| Role ID | Name | Specialisation | Knowledge file |
|---|---|---|---|
| `alex` | Alex | Office Receptionist | `alex.json` |
| `maya` | Maya | Project Manager | `maya.json` |
| `ryan` | Ryan | HR Assistant | `ryan.json` |
| `zara` | Zara | Technical Assistant | `zara.json` |
| `sam`  | Sam  | Meeting Intelligence | `sam-meeting.json` + per-request transcript |

All five share one endpoint (`POST /api/chat`) except Sam's meeting-specific endpoints.

---

## 5. Workers AI Model

**Selected model:** `@cf/meta/llama-3.1-8b-instruct`

This model is documented by Cloudflare as available on the Free plan (10,000 neurons/day).

> **Verify before deploying:**
> ```bash
> cd worker
> npx wrangler ai models list
> ```
> Look for `@cf/meta/llama-3.1-8b-instruct` or `@cf/meta/llama-3-8b-instruct` in the output.
> If the model is unavailable, update `AI_MODEL` in `wrangler.toml` and `src/config.js`.

---

## 6. API Contract (Summary)

### POST /api/chat
```json
Request:  { "role": "alex|maya|ryan|zara", "message": "...", "conversationId": "optional" }
Response: { "success": true, "role": "...", "reply": "...", "conversationId": "..." }
Error:    { "success": false, "error": "ai_unavailable|invalid_role|missing_message", "message": "..." }
```

### POST /api/meeting/summarize
```json
Request:  { "meetingId": "...", "transcript": [...], "missedInterval": { "start": "10:40", "end": "11:15" } }
Response: { "success": true, "meetingId": "...", "summary": "...", "topics": [], "decisions": [], "actionItems": [] }
```

### POST /api/meeting/ask
```json
Request:  { "meetingId": "...", "question": "...", "transcript": [] }
Response: { "success": true, "meetingId": "...", "answer": "...", "grounded": true }
```

### POST /api/meeting/transcript
```json
Request:  { "meetingId": "...", "segment": { "timestamp": "...", "speaker": "...", "text": "..." } }
Response: { "success": true, "meetingId": "...", "message": "Transcript segment accepted" }
```

### GET /health
```json
Response: { "status": "ok", "service": "rejoin-ai-worker", "version": "2.0.0", "ai_model": "...", "timestamp": "..." }
```

---

## 7. Error / Fallback Strategy

If Workers AI is unavailable (rate limit, timeout, model error), the Worker returns:
```json
{ "success": false, "error": "ai_unavailable", "message": "AI model temporarily unavailable." }
```

The existing frontend keyword-scoring engines (`processQuery`, `askAI`) remain in place as fallbacks. **Person 04** will wire the fallback logic when integrating the Worker URL into the panels.

---

## 8. Conversation History

Conversation history is stored in a **module-level in-memory Map** keyed by `role:conversationId`. Each entry stores up to 5 turns (10 messages). This resets on Worker cold start.

> **Prototype limitation:** History does not persist across Worker restarts or multiple Worker instances. This is acceptable for a hackathon demo. For production, replace with Cloudflare KV or Durable Objects.

---

## 9. CORS Configuration

| Scenario | Setting |
|---|---|
| Local `wrangler dev` | `ALLOWED_ORIGINS=*` (from `.dev.vars`) |
| Hackathon demo | `ALLOWED_ORIGINS=*` (Cloudflare tunnel URL is unpredictable) |
| Production | Set `ALLOWED_ORIGINS` as a secret in the Cloudflare dashboard |

The Worker always allows `http://localhost:5173` and `http://localhost:3001` regardless of `ALLOWED_ORIGINS`.

---

## 10. Files That Must Remain Untouched

| File | Reason |
|---|---|
| `src/App.jsx` | Member 4's root component |
| `src/main.jsx` | App entry point |
| `src/components/MemoryWall.jsx` | Checkpoint 1 panel |
| `src/components/Receptionist.jsx` | Checkpoint 1 panel |
| `src/components/RejoinZone.jsx` | Checkpoint 1 panel |
| `src/data/meetingData.js` | Master data — shared by all panels |
| `src/data/rejoinData.js` | Jim's catch-up data |
| `src/services/receptionistService.js` | Frontend fallback engine |
| `server/index.js` | Express tunnel server |
| `vite.config.js` | Vite proxy config |

---

## 11. Recommended Implementation Order

1. Worker scaffold (`wrangler.toml`, `package.json`, `.gitignore`, `.dev.vars.example`)
2. Knowledge JSON files (data foundation for all prompts)
3. Utility modules (`cors.js`, `history.js`, `validation.js`)
4. System prompts (`roles/prompts.js`)
5. Health handler → `GET /health` ← verify Worker boots and AI binding resolves
6. Chat handler → `POST /api/chat` with Alex first, then Maya/Ryan/Zara
7. Meeting handler → Sam's three endpoints
8. Main router (`src/index.js`)
9. Test all roles + meeting endpoints
10. Document API contract for Person 04

---

## 12. Files to Create

| File | Purpose |
|---|---|
| `worker/wrangler.toml` | Workers configuration |
| `worker/package.json` | wrangler dev dependency |
| `worker/.gitignore` | Exclude `.dev.vars` |
| `worker/.dev.vars.example` | Local secret template |
| `worker/README.md` | Setup + deployment guide |
| `worker/knowledge/alex.json` | Alex's office knowledge |
| `worker/knowledge/maya.json` | Maya's project knowledge |
| `worker/knowledge/ryan.json` | Ryan's HR knowledge |
| `worker/knowledge/zara.json` | Zara's technical knowledge |
| `worker/knowledge/sam-meeting.json` | Sam's sample meeting transcript |
| `worker/src/config.js` | Model name + constants |
| `worker/src/index.js` | Worker entry point + router |
| `worker/src/handlers/health.js` | GET /health |
| `worker/src/handlers/chat.js` | POST /api/chat |
| `worker/src/handlers/meeting.js` | POST /api/meeting/* |
| `worker/src/roles/prompts.js` | All five system prompts |
| `worker/src/utils/cors.js` | CORS helpers |
| `worker/src/utils/history.js` | Conversation history |
| `worker/src/utils/validation.js` | Request validation |
| `docs/WORKER_API_CONTRACT.md` | Full API contract for Person 04 |
