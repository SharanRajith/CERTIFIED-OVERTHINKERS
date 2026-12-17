# Cloudflare Tunnel Setup — RE:JOIN AI

Cloudflare Tunnel (`cloudflared`) creates a secure outbound connection from your
local machine to Cloudflare's edge, giving the RE:JOIN AI backend a public HTTPS
URL — no port-forwarding, no firewall rules, no Cloudflare account required for
Quick Tunnels.

---

## Table of Contents

1. [Overview](#overview)
2. [Prerequisites](#prerequisites)
3. [Installation](#installation)
4. [Backend Configuration](#backend-configuration)
5. [Frontend Configuration](#frontend-configuration)
6. [Starting the Tunnel](#starting-the-tunnel)
7. [Stopping the Tunnel](#stopping-the-tunnel)
8. [Testing Locally](#testing-locally)
9. [Remote Demo Instructions](#remote-demo-instructions)
10. [CORS Configuration](#cors-configuration)
11. [Troubleshooting](#troubleshooting)

---

## Overview

```
Browser / Remote Judge
        │
        │ HTTPS
        ▼
┌───────────────────┐
│  Cloudflare Edge  │  (trycloudflare.com subdomain)
└───────────────────┘
        │ encrypted tunnel
        ▼
┌───────────────────┐
│   cloudflared     │  runs on your laptop
│  (tunnel daemon)  │
└───────────────────┘
        │ localhost
        ▼
┌───────────────────┐
│  Express backend  │  http://localhost:3001
│  server/index.js  │
└───────────────────┘
        │ Vite proxy (/api)
        ▼
┌───────────────────┐
│  React frontend   │  http://localhost:5173
│  Vite dev server  │
└───────────────────┘
```

**Quick Tunnels** (used here) require no Cloudflare account and generate a random
`trycloudflare.com` URL that lasts for the duration of the `cloudflared` process.

---

## Prerequisites

- **Node.js** ≥ 18 (for the Express backend)
- **npm** ≥ 9
- **cloudflared** — installed via npm (see below) or as a system binary

---

## Installation

### Option A — npm (recommended, no system install required)

`cloudflared` is included as a dev dependency. After running `npm install` in the
project root it is available via `npx`:

```bash
npm install
npx cloudflared --version
```

### Option B — System binary (Windows)

Download the latest `cloudflared-windows-amd64.exe` from
<https://github.com/cloudflare/cloudflared/releases> and rename it to
`cloudflared.exe`, then add it to your PATH.

```powershell
# Verify installation
cloudflared --version
```

### Option C — System binary (macOS)

```bash
brew install cloudflared
cloudflared --version
```

### Option D — System binary (Linux / Debian)

```bash
wget https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
sudo dpkg -i cloudflared-linux-amd64.deb
cloudflared --version
```

---

## Backend Configuration

The Express backend lives in `server/index.js` and listens on **port 3001** by
default.

### Environment variables

Copy `.env.example` to `.env` and edit as needed:

```bash
cp .env.example .env
```

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | Port the Express backend listens on |
| `CORS_ORIGIN` | `*` | Comma-separated allowed origins, or `*` for all |

### Start the backend

```bash
npm run server
# → ◈ RE:JOIN AI — backend ready
# →   Local  : http://localhost:3001
# →   Health : http://localhost:3001/api/health
```

### Available endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Health check — returns `{ status: "ok", ... }` |
| GET | `/` | Root confirmation message |

---

## Frontend Configuration

The Vite dev server proxies `/api/*` requests to `http://localhost:3001`
automatically during local development (configured in `vite.config.js`).

For **remote access through the tunnel**, set `VITE_API_BASE_URL` in your `.env`:

```bash
# .env — replace with your actual tunnel URL
VITE_API_BASE_URL=https://abc123.trycloudflare.com
```

Then restart the Vite dev server (`npm run dev`) for the variable to take effect.

The React frontend reads this variable via `import.meta.env.VITE_API_BASE_URL`.

---

## Starting the Tunnel

### Step 1 — Start the backend

Open **Terminal 1**:

```bash
npm run server
```

### Step 2 — Start the Cloudflare Quick Tunnel

Open **Terminal 2**:

```bash
npm run tunnel:api
```

Which runs:

```bash
npx cloudflared tunnel --url http://localhost:3001
```

After ~5 seconds you will see output like:

```
INF  Thank you for trying Cloudflare Tunnel. Generating a temporary hostname.
INF  Your quick Tunnel has been created! Visit it at:
INF  https://abc-def-123.trycloudflare.com
```

**Copy that URL** — this is your public API endpoint.

### Step 3 — Update frontend (for remote access)

```bash
# .env
VITE_API_BASE_URL=https://abc-def-123.trycloudflare.com
```

Restart the Vite dev server (`npm run dev`).

### Step 4 — (Optional) Expose the entire frontend

To give remote judges a public URL for the full React app:

Open **Terminal 3**:

```bash
npm run tunnel:app
```

Which runs:

```bash
npx cloudflared tunnel --url http://localhost:5173
```

This generates a second tunnel URL for the Vite dev server itself.

---

## Stopping the Tunnel

Press **Ctrl+C** in the terminal running `cloudflared`. The tunnel URL immediately
becomes invalid. The Express backend and Vite dev server continue running locally.

---

## Testing Locally

### 1. Verify the backend is running

```bash
curl http://localhost:3001/api/health
# → {"status":"ok","service":"rejoin-ai","version":"1.0.0","timestamp":"..."}
```

Or open <http://localhost:3001/api/health> in a browser.

### 2. Verify Vite proxy is working

With the backend running and Vite dev server running (`npm run dev`):

```bash
curl http://localhost:5173/api/health
# → same JSON response (routed via Vite proxy)
```

### 3. Verify the tunnel URL works

After starting `npm run tunnel:api`, test with the generated URL:

```bash
curl https://abc-def-123.trycloudflare.com/api/health
# → {"status":"ok","service":"rejoin-ai","version":"1.0.0","timestamp":"..."}
```

### 4. Verify CORS

```bash
curl -H "Origin: http://localhost:5173" \
     -H "Access-Control-Request-Method: GET" \
     -X OPTIONS \
     https://abc-def-123.trycloudflare.com/api/health -v
# → Look for: Access-Control-Allow-Origin: http://localhost:5173
```

### 5. Verify the three frontend panels still work

Start both backend and frontend locally:

```bash
# Terminal 1
npm run server

# Terminal 2
npm run dev
```

Open <http://localhost:5173> and verify:
- MemoryWall panel opens and renders timeline
- Receptionist panel opens and responds to messages
- RejoinZone panel opens and shows Jim's catch-up data

---

## Remote Demo Instructions

Scenario: you are presenting to judges who are not on your local network.

```
1. npm run server           ← Terminal 1 (keep running)
2. npm run dev              ← Terminal 2 (keep running)
3. npm run tunnel:api       ← Terminal 3 → note API tunnel URL
4. npm run tunnel:app       ← Terminal 4 → note App tunnel URL

5. Update .env:
   VITE_API_BASE_URL=https://<api-tunnel-url>

6. Restart: npm run dev (Ctrl+C then restart in Terminal 2)

7. Share the App tunnel URL with judges.
   They open it in any browser — no VPN, no port forwarding needed.
```

> The tunnel URL changes on every start. Update `.env` and restart
> the dev server each time you restart `cloudflared`.

---

## CORS Configuration

The backend defaults to `CORS_ORIGIN=*` (allow all origins), which is appropriate
for a hackathon Quick Tunnel where the tunnel URL is unpredictable.

To tighten CORS for a specific deployment:

```bash
# .env
CORS_ORIGIN=http://localhost:5173,https://abc-def-123.trycloudflare.com
```

Restart the backend for the change to take effect.

---

## Troubleshooting

### `cloudflared: command not found` after `npm install`

```bash
npx cloudflared --version   # always works if installed via npm
```

### Tunnel won't start — `ERR_TOO_MANY_REDIRECTS`

The backend must be running before you start the tunnel. Start `npm run server`
first, then `npm run tunnel:api`.

### `403 Forbidden` through the tunnel

Cloudflare may block certain paths on `trycloudflare.com`. Ensure the backend
is not returning a 403 for `/api/health`. Test locally first.

### CORS error in browser console

Check that `CORS_ORIGIN` in `.env` includes the origin shown in the error.
Restart the backend after any `.env` change.

### Tunnel URL works in `curl` but not in the browser (CORS)

The browser sends an `Origin` header; `curl` does not. Set `CORS_ORIGIN=*` in
`.env` and restart the backend.

### Windows: binaries blocked by Application Control Policy (WDAC)

If the project lives in `C:\Users\...\Downloads\`, Windows Application Control
Policy (WDAC) may block unsigned `.node` native binaries. This affects **two**
components:

1. **Vite / Rolldown** — `@rolldown/binding-win32-x64-msvc.node` is blocked,
   so `npm run dev` and `npm run build` fail.
2. **cloudflared** — the tunnel binary may also be blocked.

**Fix: move the project out of Downloads.**

```powershell
# Move to Documents (or Desktop)
Move-Item "C:\Users\$env:USERNAME\Downloads\CERTIFIED-OVERTHINKERS" `
          "C:\Users\$env:USERNAME\Documents\CERTIFIED-OVERTHINKERS"

cd "C:\Users\$env:USERNAME\Documents\CERTIFIED-OVERTHINKERS"
npm install   # re-install in the new location
npm run dev   # Vite works here
```

> **Note:** `server/index.js` (pure Node.js, no native addons) and
> `cloudflared tunnel` (npm wrapper) are **not** affected by WDAC when
> run from Documents/Desktop.

### Port 3001 already in use

```bash
# Windows — find and kill the process
netstat -ano | findstr :3001
taskkill /PID <PID> /F
```

### Local dev without Cloudflare

The application works fully without `cloudflared`. Just run:

```bash
npm run server   # Terminal 1
npm run dev      # Terminal 2
```

All three panels (MemoryWall, Receptionist, RejoinZone) function normally using
the Vite dev-server proxy at `http://localhost:5173`.
