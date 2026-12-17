# AR mode: place the office in your room (WebXR + ARCore)

## Requirements
- Android phone that supports ARCore, with **Google Play Services for AR** installed/updated.
- **Chrome for Android** (WebXR `immersive-ar` + `hit-test`).
- The page must be a **secure context**: `https://…` or `http://localhost`.
- iPhone/Safari and desktop browsers do not support `immersive-ar`. The page says so and keeps the button disabled.

## Open it on a phone
**Option A: USB (quickest during development)**
1. Enable *Developer options → USB debugging* on the phone and connect it.
2. On the computer: `npm run dev`, then `adb reverse tcp:5173 tcp:5173`.
3. On the phone, open Chrome at `http://localhost:5173/#ar`. Because it's localhost, it counts as a secure context.

**Option B: HTTPS hosting**
`npm run build` and deploy `dist/` to any HTTPS static host (Netlify, Vercel, GitHub Pages…), then open `https://<host>/#ar`.

A plain `http://<LAN-IP>:5173` URL will **not** work, because WebXR is blocked on insecure origins.

## Using it
1. Landing page → **ENTER AR EXPERIENCE** (or go straight to `/#ar`).
2. Tap **ENTER AR EXPERIENCE** and allow camera access.
3. *Move your phone slowly to scan the floor* until the ring (reticle) appears; the office preview follows it.
   Use ⟲ / ⟳ to turn it, then tap the screen or **PLACE OFFICE**.
4. After placement: **−/+** scale (1:50 … 1:5, default 1:13 ≈ 2.4 × 1.6 m), ⟲/⟳ rotate,
   **Reset placement**, **Exit AR**. Tap Reception, Conference Room, Memory Wall, RE:JOIN Zone
   (or Workspace / Manager Cabin / Break Room) to show its info card.
5. **Walk the employee:** after placement the player stands just inside the entrance (`SPAWN_POINT`),
   marked by a teal beacon above the walls. Drag the on-screen joystick (bottom left): *up* walks away
   from the phone, *down* toward it, left/right sideways; a full push jogs. Walls and furniture block
   the player (Member 2's collision against `COLLIDERS` / `OFFICE_BOUNDS`). A *Near: …* chip shows the
   closest interaction point. **Back to entrance** returns the player to the spawn point.
   Dragging the joystick never places the office or selects a room.

### Player in AR
`<ARPlayer/>` renders Member 2's `<Player/>` (unchanged) as a child of `<Office/>`, so it shares the
office's coordinates, WebXR anchor, rotation and scale. The joystick only sets the `keysRef` /
`cameraStateRef.yaw` inputs that `Player` already reads; the direction is the phone's view direction
converted into office-local space. The AR camera is the phone and is never moved by code.

## Desktop test mode (emulator, not real AR)
`http://localhost:5173/?xr-emulate#ar` loads the IWER WebXR emulator (Meta Quest 3 in a synthetic room).
The UI labels it **EMULATED AR**. It only exercises the code path and is not proof that ARCore works.
In Chrome the emulator only installs when no native `navigator.xr` exists, so it works out of the box in
browsers without WebXR.

## Files
| File | Purpose |
|---|---|
| `src/ExperienceRoot.jsx` | Chooses *Explore 3D Office* (`/`, App.jsx unchanged) vs *AR* (`/#ar`); floating AR launcher on the landing page |
| `src/components/ARExperience.jsx` | XR store, support detection, errors, intro screen, AR Canvas |
| `src/components/ARPlacement.jsx` | Hit-test reticle, preview, placement + WebXR anchor, tap-to-identify hotspots |
| `src/components/ARControls.jsx` | Touch overlay UI (WebXR DOM overlay) |
| `src/components/ARPlayer.jsx` | Puts Member 2's `<Player/>` in the AR office; joystick → player input; locator beacon |
| `src/components/ARJoystick.jsx` | On-screen virtual joystick (pointer/touch) |
| `src/styles/ar.css` | AR styles |

The AR page reuses `<Office/>` with `withLighting={false} shadows={false} reflections={false} showGround={false}`.
