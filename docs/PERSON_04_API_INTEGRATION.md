# Person 04 API Integration Guide — RE:JOIN AI Worker

**Target Owner:** Person 04 (Frontend Integration)  
**Backend Owner:** Person 03 (AI Backend Developer)  
**Source of Truth:** `worker/src/index.js`, `worker/src/handlers/*.js`, `worker/src/utils/*.js`, `worker/wrangler.toml`

---

## 1. Environment & Base URL Configuration

- **Local Wrangler Dev URL:** `http://localhost:8787` (`cd worker && npx wrangler dev --local`)
- **Cloudflare Deployment Status:** *Not deployed (local development only).* Do not run `wrangler deploy` or configure production secrets in frontend files.
- **Frontend Env Variable Recommendation:** Configure `VITE_WORKER_URL` in `.env` (defaulting to `http://localhost:8787`). Keep Checkpoint 1 `VITE_API_BASE_URL` / Express tunnel (`server/index.js` on port `3001`) intact.
- **Ready-to-Use Integration Client:** [aiWorkerService.js](../src/services/aiWorkerService.js) provides drop-in async helpers (`checkWorkerHealth`, `askReceptionist`, `chatWithColleague`, `summarizeMeeting`, `askMeeting`, `pushTranscriptSegments`, `getMemoryWallIntelligence`) with configurable base URL, retries on `502`/`503`/`504`, structured error objects, demo-fallback flags (`source: 'live' | 'demo-fallback'`, `isDemo`), and zero secrets.

---

## 2. Supported AI Colleagues

| Role ID | Colleague | Endpoint(s) | Knowledge Source |
|---|---|---|---|
| `alex` | Alex — AI Receptionist | `POST /api/chat` | `worker/knowledge/alex.json` |
| `maya` | Maya — AI Project Manager | `POST /api/chat` | `worker/knowledge/maya.json` |
| `ryan` | Ryan — AI HR Assistant | `POST /api/chat` | `worker/knowledge/ryan.json` |
| `zara` | Zara — AI Technical Assistant | `POST /api/chat` | `worker/knowledge/zara.json` |
| `sam` | Sam — AI Meeting Intelligence | `POST /api/meeting/summarize`, `/ask`, `/transcript` | `worker/knowledge/sam-meeting.json` + per-`meetingId` store |

---

## 3. CORS & Headers

- **Always-allowed local origins (`LOCAL_ORIGINS`):**
  - `http://localhost:5173`
  - `http://localhost:3001`
  - `http://127.0.0.1:5173`
  - `http://127.0.0.1:3001`
- **Additional allowed origins:** Controlled by `ALLOWED_ORIGINS` (`"*"` in `worker/wrangler.toml` for local dev / Quick Tunnels; comma-separated origins for production). If `ALLOWED_ORIGINS` is unset/empty, only `LOCAL_ORIGINS` are permitted.
- **Preflight:** `OPTIONS` requests return `204 No Content` for allowed origins and `403 Forbidden` for disallowed origins.
- **Allowed methods:** `GET, POST, OPTIONS`
- **Allowed headers:** `Content-Type, Authorization`

---

## 4. Conversation ID & Meeting ID Handling

### Conversation IDs (`POST /api/chat`)
- `conversationId` is **optional** (`string`, 1–128 chars after trim).
- If omitted, `null`, or `""`, the Worker generates a fresh UUID (`crypto.randomUUID()`) and returns it in the JSON response.
- If provided as whitespace-only (`"   "`), non-string, or >128 chars, the Worker returns `400 invalid_conversation_id`.
- History is stored in-memory keyed by `${role}:${conversationId}`, bounded to the **most recent 5 turns (10 messages)**, so different users (`conversationId`) and different colleagues (`role`) stay isolated.
- **Prototype limitation:** In-memory history resets on Worker cold start.

### Meeting IDs (`POST /api/meeting/*`)
- `meetingId` is **required** (`string`, 1–128 chars after trim).
- Each `meetingId` has its own isolated in-memory transcript store.
- Pre-seeded sample meeting: `mtg-2026-12-15-sales-weekly` (matches `MEETING.id` in `src/data/meetingData.js`). Any other `meetingId` starts empty unless populated via `POST /api/meeting/transcript` or passed via `transcript` in the request body.

### Sample-Data & Disconnected-Browser Limitation
- A disconnected participant's browser cannot record audio/transcript while offline. For this prototype, Sam relies on `sam-meeting.json` for `mtg-2026-12-15-sales-weekly` or transcript segments pushed to `/api/meeting/transcript` from a server/active participant.

---

## 5. Error & Rate-Limit Behavior

All `4xx`/`5xx` errors return:
```json
{
  "success": false,
  "error": "error_code",
  "message": "Human-readable explanation"
}
```

| Status | `error` | Cause & Frontend Action |
|---|---|---|
| `400` | `invalid_json`, `missing_role`, `invalid_role`, `missing_message`, `invalid_conversation_id`, `missing_meeting_id`, `missing_question`, `invalid_interval`, `invalid_transcript`, `missing_segment`, `invalid_segment`, `invalid_segments` | Fix client payload before retrying. |
| `404` | `not_found` | Unknown route path. |
| `405` | `method_not_allowed` | Wrong HTTP method for endpoint. |
| `413` | `transcript_too_large` | Transcript exceeds `200` segments (`100` for batch `/transcript`) or `50,000` characters. |
| `429` | `rate_limited` | Workers AI rate limit or daily neuron quota reached (`Retry-After: 30` header included). Fall back to local engine (`processQuery` / `askAI`). |
| `502` | `ai_empty_response` | Model returned empty output. Retry or fall back locally. |
| `503` | `ai_unavailable` | `env.AI` missing or Workers AI error. Fall back locally. |
| `504` | `ai_timeout` | Workers AI exceeded `25s` timeout. Retry or fall back locally. |

---

## 6. Endpoint Specifications

### 6.1 `GET /health` (alias `GET /api/health`)

- **Purpose:** Verify Worker readiness, active AI model, and `env.AI` binding.
- **Method & Path:** `GET /health`
- **Headers:** `Origin` (optional for browsers)
- **Request JSON:** None
- **Success Response (`200 OK`):**
```json
{
  "status": "ok",
  "service": "rejoin-ai-worker",
  "version": "2.0.0",
  "environment": "development",
  "ai_model": "@cf/meta/llama-3.1-8b-instruct",
  "ai_binding": true,
  "timestamp": "2026-12-17T10:15:00.000Z"
}
```
- **Error Response (`405 Method Not Allowed`):**
```json
{
  "success": false,
  "error": "method_not_allowed",
  "message": "Use GET for /health."
}
```
- **Validation Rules:** HTTP method must be `GET`.
- **Example `curl`:**
```bash
curl http://localhost:8787/health
```
- **Frontend Integration Notes:** Poll on app startup or settings panel to detect whether live AI is online (`status === "ok" && ai_binding === true`).

---

### 6.2 `POST /api/chat`

- **Purpose:** Multi-turn chat with `alex`, `maya`, `ryan`, or `zara`.
- **Method & Path:** `POST /api/chat`
- **Headers:** `Content-Type: application/json`
- **Request JSON:**
```json
{
  "role": "alex",
  "message": "Where is Conference Room A?",
  "conversationId": "session-123"
}
```
- **Success Response (`200 OK`):**
```json
{
  "success": true,
  "role": "alex",
  "reply": "Conference Room A is on the second floor, east wing. It seats 10 and has a projector and HDMI.",
  "conversationId": "session-123",
  "historyTurns": 1,
  "model": "@cf/meta/llama-3.1-8b-instruct"
}
```
- **Error Response (`400` / `429` / `502` / `503` / `504`):**
```json
{
  "success": false,
  "error": "invalid_role",
  "message": "Invalid role \"dwight\". Supported chat roles: alex, maya, ryan, zara. Use /api/meeting/* for Sam."
}
```
- **Validation Rules:**
  - Body must be a JSON object.
  - `role` required; must be `alex`, `maya`, `ryan`, or `zara` (case-insensitive).
  - `message` required; non-empty string, max `2000` chars.
  - `conversationId` optional; if provided (non-empty), must be a string <= `128` chars (whitespace-only returns `400`).
- **Example `curl`:**
```bash
curl -X POST http://localhost:8787/api/chat \
  -H "Content-Type: application/json" \
  -d '{"role":"alex","message":"Where is Conference Room A?","conversationId":"session-123"}'
```
- **Frontend Integration Notes:** Persist the returned `conversationId` per colleague tab/session in React state. On `429`/`503`/`504`/network error, fall back to `processQuery(query)` in `src/services/receptionistService.js` for Alex.

---

### 6.3 `POST /api/meeting/summarize`

- **Purpose:** Generate a missed-interval catch-up summary, topics, decisions, and action items (with explicitly stated owners only) via Sam.
- **Method & Path:** `POST /api/meeting/summarize`
- **Headers:** `Content-Type: application/json`
- **Request JSON:**
```json
{
  "meetingId": "mtg-2026-12-15-sales-weekly",
  "missedInterval": {
    "start": "10:40",
    "end": "11:15"
  }
}
```
*(Optional `transcript`: array of `{ timestamp, speaker, text, relativeMin? }` overrides stored segments for that call.)*
- **Success Response (`200 OK`):**
```json
{
  "success": true,
  "meetingId": "mtg-2026-12-15-sales-weekly",
  "summary": "After 10:40 AM, Stanley flagged Staples undercutting on the Lackawanna County contract, and the team approved The Dunder Deal.",
  "topics": ["Staples Threat", "The Dunder Deal", "Year-End Outreach"],
  "decisions": [
    {
      "title": "The Dunder Deal Approved",
      "details": "10% loyalty bundle on paper + toner orders over $1,000/mo effective Jan 1, 2027.",
      "timestamp": "10:58 AM"
    }
  ],
  "actionItems": [
    {
      "task": "Design marketing materials",
      "owner": "Pam Beesly",
      "dueDate": ""
    }
  ],
  "missedInterval": { "start": "10:40", "end": "11:15" },
  "segmentCount": 16,
  "totalSegments": 28,
  "model": "@cf/meta/llama-3.1-8b-instruct"
}
```
*(When transcript or missed interval has 0 matching segments, returns `200 OK` with `empty: true`, `segmentCount: 0`, and empty `topics`/`decisions`/`actionItems` arrays.)*
- **Error Response (`400` / `413` / `429` / `503` / `504`):**
```json
{
  "success": false,
  "error": "invalid_interval",
  "message": "missedInterval \"start\" must not be later than \"end\"."
}
```
- **Validation Rules:**
  - `meetingId` required (non-empty string, max `128` chars).
  - `missedInterval` optional; if present, `start` and `end` must be valid time strings (`"10:40"`, `"10:40 AM"`, `"14:30"`, or ISO) with `start <= end`.
  - `transcript` optional; if present, must be an array of valid segments (`<= 200` segments, `<= 50,000` chars).
- **Example `curl`:**
```bash
curl -X POST http://localhost:8787/api/meeting/summarize \
  -H "Content-Type: application/json" \
  -d '{"meetingId":"mtg-2026-12-15-sales-weekly","missedInterval":{"start":"10:40","end":"11:15"}}'
```
- **Frontend Integration Notes:** Pass `MEETING.id` (`"mtg-2026-12-15-sales-weekly"`) and Jim's disconnection window (`start: "10:48 AM"`, `end: "11:15 AM"`) from `rejoinData.js`. Fall back to `MISSED_SUMMARY` on error.

---

### 6.4 `POST /api/meeting/ask`

- **Purpose:** Ask Sam a question grounded strictly in the meeting transcript (or missed interval).
- **Method & Path:** `POST /api/meeting/ask`
- **Headers:** `Content-Type: application/json`
- **Request JSON:**
```json
{
  "meetingId": "mtg-2026-12-15-sales-weekly",
  "question": "What discount was approved for The Dunder Deal?",
  "missedInterval": {
    "start": "10:40",
    "end": "11:15"
  }
}
```
- **Success Response (`200 OK`, grounded):**
```json
{
  "success": true,
  "meetingId": "mtg-2026-12-15-sales-weekly",
  "answer": "The Dunder Deal was approved at 10:58 AM as a 10% loyalty bundle discount on combined paper and toner orders over $1,000 per month.",
  "grounded": true,
  "segmentCount": 16,
  "model": "@cf/meta/llama-3.1-8b-instruct"
}
```
*(If no transcript segments match, returns `200 OK` with `grounded: false` and `segmentCount: 0`.)*
- **Error Response (`400` / `413` / `429` / `503` / `504`):**
```json
{
  "success": false,
  "error": "missing_question",
  "message": "Field \"question\" must be a non-empty string (max 1000 characters)."
}
```
- **Validation Rules:**
  - `meetingId` required (non-empty string, max `128` chars).
  - `question` required (non-empty string, max `1000` chars).
  - Optional `transcript` (`<= 200` segments, `<= 50,000` chars) and `missedInterval`.
- **Example `curl`:**
```bash
curl -X POST http://localhost:8787/api/meeting/ask \
  -H "Content-Type: application/json" \
  -d '{"meetingId":"mtg-2026-12-15-sales-weekly","question":"What was assigned to Jim?"}'
```
- **Frontend Integration Notes:** Wire RejoinZone's Ask-AI tab to this endpoint; fall back to `askAI(query)` in `src/data/rejoinData.js` if the Worker is unreachable or rate-limited.

---

### 6.5 `POST /api/meeting/transcript`

- **Purpose:** Ingest one or more transcript segments incrementally into an isolated `meetingId` store (deduplicated and sorted chronologically).
- **Method & Path:** `POST /api/meeting/transcript`
- **Headers:** `Content-Type: application/json`
- **Request JSON (single `segment` or batch `segments`):**
```json
{
  "meetingId": "mtg-live-001",
  "segment": {
    "timestamp": "10:48 AM",
    "speaker": "Stanley Hudson",
    "text": "Staples is offering 15% bulk discounts on the Lackawanna County contract.",
    "relativeMin": 48
  }
}
```
- **Success Response (`200 OK`):**
```json
{
  "success": true,
  "meetingId": "mtg-live-001",
  "addedCount": 1,
  "totalSegments": 1,
  "message": "Transcript segment accepted"
}
```
- **Error Response (`400` / `413`):**
```json
{
  "success": false,
  "error": "invalid_segment",
  "message": "Field \"segment\" must contain non-empty string fields: timestamp, speaker, text."
}
```
- **Validation Rules:**
  - `meetingId` required (non-empty string, max `128` chars).
  - Either `segment` or non-empty `segments` array (`<= 100` segments, `<= 50,000` chars) required.
  - Each segment requires non-empty `timestamp` (`<= 64`), `speaker` (`<= 120`), and `text` (`<= 4000`).
- **Example `curl`:**
```bash
curl -X POST http://localhost:8787/api/meeting/transcript \
  -H "Content-Type: application/json" \
  -d '{"meetingId":"mtg-live-001","segment":{"timestamp":"10:48 AM","speaker":"Stanley Hudson","text":"Staples is offering 15% bulk discounts."}}'
```
- **Frontend Integration Notes:** Duplicate `{ timestamp, speaker, text }` entries are ignored (`addedCount: 0`), so client retries are idempotent.

---

## 7. Ready-to-Send Handoff Message for Person 04

> Hey! The Cloudflare Workers AI backend for Checkpoint 2 is implemented and ready for integration on `feature/ai-experience` (local dev URL: `http://localhost:8787` via `cd worker && npm run dev`; not deployed to `workers.dev` yet until Cloudflare login).
>
> **Endpoints:**
> - `GET /health` — status, active model, and `ai_binding` check
> - `POST /api/chat` — `{ role: "alex"|"maya"|"ryan"|"zara", message, conversationId? }` → `{ success, role, reply, conversationId, historyTurns, model }` (auto-generates `conversationId` if omitted; keeps 5 turns per `(role, conversationId)`)
> - `POST /api/meeting/summarize` — `{ meetingId, missedInterval?: { start, end }, transcript? }` → `{ success, meetingId, summary, topics, decisions, actionItems, segmentCount, totalSegments }`
> - `POST /api/meeting/ask` — `{ meetingId, question, missedInterval?, transcript? }` → `{ success, meetingId, answer, grounded, segmentCount }`
> - `POST /api/meeting/transcript` — `{ meetingId, segment | segments }` → `{ success, meetingId, addedCount, totalSegments, message }`
>
> Use `meetingId: "mtg-2026-12-15-sales-weekly"` for the pre-seeded sample meeting from `meetingData.js`, and keep `processQuery()` / `askAI()` as fallbacks when the Worker returns `429` / `503` / `504` or is offline. Full request/response schemas and `curl` examples are in `docs/PERSON_04_API_INTEGRATION.md`.
