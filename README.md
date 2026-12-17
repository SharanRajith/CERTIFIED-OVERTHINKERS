# RE:JOIN AI — THE DUNDER MIFFLINVERSE

A 3D virtual corporate office and AI meeting re-entry workspace built with React, Vite, Three.js, `@react-three/fiber`, and `@react-three/drei`.

## Project Overview

**RE:JOIN AI — The Dunder Mifflinverse** turns missed meetings and scattered branch context into a spatial 3D Scranton Virtual Branch. Employees enter as **Michael Scott (Regional Manager)**, walk the floor in third-person, check in with **Pam Beesly AI** at Reception, browse pinned institutional knowledge on the **Memory Wall**, and get 30-second AI meeting catch-ups inside the **RE:JOIN Zone**.

All data runs locally via `src/data/meetingData.js` with zero backend or authentication required.

## Features

- **Cinematic Landing Screen**: Dark navy, blue, white, and violet glassmorphic interface accented with subtle sage, blush, and lavender highlights, active employee card (`Michael Scott — Regional Manager — ONLINE`), and **ENTER THE BRANCH** launch flow.
- **Loading Transition (`LoadingScreen.jsx`)**: Progressive animated initialization sequence entering the 3D Virtual Branch.
- **3D Scranton Virtual Branch (`Office.jsx`)**:
  - **Reception Desk** (Pam Beesly AI concierge)
  - **Main Bullpen** (workstations, monitors, paper stacks, plants)
  - **Glass-Walled Conference Room** (executive table & screen)
  - **Memory Wall** (illuminated archive board)
  - **RE:JOIN Zone Pod** (floating holographic AI core & lounge seating)
- **Third-Person Avatar, Camera & Controls (`Player.jsx`, `Camera.jsx`, `Controls.jsx`, `Interaction.jsx`)**:
  - Walk with `WASD` / `Arrow Keys`
  - Smooth third-person follow camera + free `OrbitControls` drag/zoom with floor/wall anti-clipping bounds
  - Proximity detection + `E` key / click interaction prompts
- **Interactive AI Panels (`MemoryWall.jsx`, `Receptionist.jsx`, `RejoinZone.jsx`)**:
  - **Memory Wall**: Search, filter by category, pin/unpin, and add new branch memories.
  - **Receptionist**: Chat with Pam Beesly AI, inspect visitor queue, and browse the branch staff directory.
  - **RE:JOIN Zone**: Review missed meetings, 30-second AI catch-up briefs, key decisions, interactive action items, transcript highlights, and one-click pinning to the Memory Wall.
- **Navigation, HUD & Notifications (`Navigation.jsx`, `HUD.jsx`, `App.jsx`)**:
  - Top bar (`Office`, `Memory Wall`, `Reception`, `RE:JOIN Zone`, `Help`, `Exit`), persistent employee HUD, Help overlay, Escape-key closing, and toast notifications.

## Installation & Launch

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (default `http://localhost:5173`).

### Production Build

```bash
npm run build
npm run preview
```

## Controls

- `W A S D` or `Arrow Keys`: Walk Michael Scott around the virtual office floor
- `Left Mouse Drag`: Orbit camera around the branch
- `Scroll Wheel`: Zoom camera in and out
- `E` (or `Enter` near a zone): Open the highlighted nearby station
- `Click 3D Zone / Top Nav`: Focus camera on a zone and open its panel
- `Esc`: Close any open panel or the Help overlay

## File Structure

```text
src/
├── App.jsx                   # Central integration shell, screens, state & toasts
├── main.jsx                  # React entry point
├── components/
│   ├── Camera.jsx            # Smooth third-person follow & zone-focus camera
│   ├── Controls.jsx          # Keyboard movement & interaction hook/controller
│   ├── Environment.jsx       # Member 1: Architectural shell, walls, doors & lighting
│   ├── Furniture.jsx         # Member 1: Reusable low-poly office furniture & materials
│   ├── HUD.jsx               # Employee status, coords & controls overlay
│   ├── Interaction.jsx       # Proximity detection, clickable rings & zone labels
│   ├── LoadingScreen.jsx     # Branded loading transition
│   ├── MemoryWall.jsx        # Searchable/pinnable branch memory board
│   ├── Navigation.jsx        # Top bar navigation
│   ├── Player.jsx            # Third-person 3D avatar & movement
│   ├── Receptionist.jsx      # Pam Beesly AI concierge, visitors & staff
│   ├── RejoinZone.jsx        # AI meeting catch-up & action item hub
│   └── Rooms.jsx             # Member 1: 5 furnished rooms, colliders & anchors
├── data/
│   └── meetingData.js        # Sample employee, memory, reception & meeting data
├── scenes/
│   └── Office.jsx            # Member 1: Complete 3D Scranton Virtual Branch scene
└── styles/
    └── main.css              # Responsive glassmorphic UI styling
```

## Team Component Ownership

| Member | Owned Files & Responsibilities |
| :--- | :--- |
| **Member 1** | `src/scenes/Office.jsx`, `src/components/Rooms.jsx`, `src/components/Furniture.jsx`, `src/components/Environment.jsx` — Complete 3D office environment, rooms, furniture, lighting & collision/anchor exports |
| **Member 2** | `src/components/Player.jsx`, `Camera.jsx`, `Controls.jsx`, `Interaction.jsx` — Controllable avatar (`resolveCircleAABBCollision`), third-person orbit/follow camera, keyboard/pointer controls & `InteractionPrompt` (commit `0901088`) |
| **Member 3** | `src/components/MemoryWall.jsx` (+ `.css`), `Receptionist.jsx` (+ `.css`), `RejoinZone.jsx` (+ `.css`), `src/data/meetingData.js`, `rejoinData.js`, `src/services/receptionistService.js` — AI feature panels and interactive workflows (`34ed783` / `cf9c2e0`) |
| **Member 4** | `src/App.jsx`, `src/main.jsx`, `HUD.jsx`, `Navigation.jsx`, `LoadingScreen.jsx`, `src/data/meetingData.js`, `src/styles/main.css` — Central integration shell, UI/UX & shared styling |
