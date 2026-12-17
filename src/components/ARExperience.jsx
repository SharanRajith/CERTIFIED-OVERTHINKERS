/**
 * ARExperience.jsx — "Enter AR Experience": place the miniature Dunder Mifflin office on a
 * real surface with WebXR immersive-ar (Google ARCore via Chrome on Android).
 *
 * Built on @react-three/xr v6 (compatible with React 18 + @react-three/fiber 8):
 *   createXRStore → store.enterAR() → <XR store> → hit test, anchors, DOM overlay.
 *
 * The desktop 3D office (App.jsx) is untouched; this page has its own <Canvas>.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { XR, XRDomOverlay, createXRStore } from '@react-three/xr'
import ARPlacement, {
  AR_DEFAULT_SCALE,
  AR_MAX_SCALE,
  AR_MINIATURE_SCALE,
  AR_MIN_SCALE,
  AR_HOTSPOTS,
} from './ARPlacement'
import ARControls from './ARControls'
import '../styles/ar.css'

// Opt-in desktop test mode: /?xr-emulate#ar on localhost loads the IWER WebXR emulator.
// It is clearly labelled as emulation in the UI and is never enabled otherwise.
export const XR_EMULATED = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('xr-emulate')

// One store for the page. Emulation is disabled (unless opted in) so desktop browsers never pretend to support
// AR, and only the features this experience needs are requested.
const xrStore = createXRStore({
  emulate: XR_EMULATED ? 'metaQuest3' : false,
  offerSession: false,
  enterGrantedSession: false,
  hitTest: 'required',
  domOverlay: true,
  anchors: true,
  handTracking: false,
  layers: false,
  meshDetection: false,
  planeDetection: false,
  depthSensing: false,
  controller: false,
  hand: false,
  transientPointer: false,
  gaze: false,
  screenInput: false,
})

const ROTATE_STEP = Math.PI / 12 // 15°
const SCALE_STEP = 1.25

/** Honest capability check: secure context → WebXR → immersive-ar support. */
function useARSupport() {
  const [support, setSupport] = useState({ status: 'checking', reason: '' })
  useEffect(() => {
    let cancelled = false
    const done = (status, reason = '') => !cancelled && setSupport({ status, reason })
    if (!window.isSecureContext) {
      done('unsupported', 'AR needs a secure page. Open the app over HTTPS (or via localhost with USB port forwarding).')
    } else if (!XR_EMULATED && (!('xr' in navigator) || !navigator.xr)) {
      done('unsupported', 'This browser has no WebXR. Use Chrome on an ARCore-supported Android phone with “Google Play Services for AR” installed.')
    } else {
      // in emulator test mode give IWER a moment to install its navigator.xr polyfill
      const delay = XR_EMULATED ? new Promise((r) => setTimeout(r, 2500)) : Promise.resolve()
      delay
        .then(() => navigator.xr?.isSessionSupported('immersive-ar') ?? false)
        .then((ok) =>
          ok
            ? done('supported')
            : done('unsupported', 'This device or browser does not support immersive AR. Use Chrome on an ARCore-supported Android phone.'),
        )
        .catch(() => done('unsupported', 'Could not check AR support on this device.'))
    }
    return () => {
      cancelled = true
    }
  }, [])
  return support
}

function describeXRError(error) {
  const name = error?.name || ''
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return 'Camera / AR permission was denied. Allow camera access for this site in Chrome settings, then try again.'
  if (name === 'NotSupportedError')
    return 'This device cannot start an AR session with surface detection (hit-test). Check that Google Play Services for AR is installed and up to date.'
  if (name === 'InvalidStateError') return 'An AR session is already running. Close it and try again.'
  return `Could not start AR: ${error?.message || String(error)}`
}

export default function ARExperience({ onExploreOffice }) {
  const support = useARSupport()
  const [session, setSession] = useState(() => xrStore.getState().session ?? null)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')

  const [phase, setPhase] = useState('scanning') // 'scanning' | 'placed'
  const [hasSurface, setHasSurface] = useState(false)
  const [anchored, setAnchored] = useState(false)
  const [scale, setScale] = useState(AR_DEFAULT_SCALE)
  const [rotation, setRotation] = useState(0)
  const [selectedId, setSelectedId] = useState(null)
  const apiRef = useRef(null)
  const playerApiRef = useRef(null)
  const joystickRef = useRef({ x: 0, y: 0 })
  const [nearInteraction, setNearInteraction] = useState(null)
  const [currentRoom, setCurrentRoom] = useState(null)

  // Expose read-only AR diagnostics for debugging via ADB / ?xr-emulate
  useEffect(() => {
    window.__arPlayerPosition = () => playerApiRef.current?.getPosition() ?? null
    window.__arDebug = () => ({
      phase,
      scale,
      rotation,
      hasSurface,
      anchored,
      currentRoom,
      nearInteraction,
      joystick: { ...joystickRef.current },
      player: playerApiRef.current?.getDebugState?.() ?? null,
    })
    return () => {
      delete window.__arPlayerPosition
      delete window.__arDebug
    }
  }, [phase, scale, rotation, hasSurface, anchored, currentRoom, nearInteraction])

  const resetState = useCallback(() => {
    setPhase('scanning')
    setHasSurface(false)
    setAnchored(false)
    setSelectedId(null)
    setNearInteraction(null)
    setCurrentRoom(null)
  }, [])

  // mirror the XR session into React state (session end → back to the intro screen)
  useEffect(
    () =>
      xrStore.subscribe((state, prev) => {
        if (state.session !== prev.session) {
          setSession(state.session ?? null)
          if (!state.session) resetState()
        }
      }),
    [resetState],
  )

  // leaving the page ends any running session
  useEffect(() => () => xrStore.getState().session?.end().catch(() => {}), [])

  const enterAR = async () => {
    setError('')
    setStarting(true)
    resetState()
    setScale(AR_DEFAULT_SCALE)
    setRotation(0)
    try {
      const started = await xrStore.enterAR()
      if (!started) setError('The AR session could not be started on this device.')
    } catch (e) {
      setError(describeXRError(e))
    } finally {
      setStarting(false)
    }
  }

  const exitAR = () => xrStore.getState().session?.end().catch(() => {})

  const handlePlace = () => apiRef.current?.place()
  const handleReset = () => {
    apiRef.current?.reset()
    setScale(AR_DEFAULT_SCALE)
    setRotation(0)
    resetState()
  }
  const handleScale = (dir) =>
    setScale((s) => Math.min(AR_MAX_SCALE, Math.max(AR_MIN_SCALE, dir > 0 ? s * SCALE_STEP : s / SCALE_STEP)))
  const handleTogglePresetScale = () =>
    setScale((s) => (s >= 0.5 ? AR_MINIATURE_SCALE : AR_DEFAULT_SCALE))
  const handleRotate = (dir) => setRotation((r) => r + dir * ROTATE_STEP)

  const selected = AR_HOTSPOTS.find((h) => h.id === selectedId) || null
  const supported = support.status === 'supported'

  return (
    <div className="ar-page">
      <Canvas
        className="ar-canvas"
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true }}
        camera={{ position: [0, 1.9, 2.9], fov: 45, near: 0.01, far: 100 }}
      >
        <XR store={xrStore}>
          <ARPlacement
            phase={phase}
            scale={scale}
            rotation={rotation}
            selectedId={selectedId}
            apiRef={apiRef}
            joystickRef={joystickRef}
            playerApiRef={playerApiRef}
            onNearChange={setNearInteraction}
            onRoomChange={setCurrentRoom}
            onHitChange={setHasSurface}
            onPlaced={({ anchored: a }) => {
              setPhase('placed')
              setAnchored(a)
            }}
            onSelect={(hotspot) => setSelectedId(hotspot ? hotspot.id : null)}
          />
          {session && (
            <XRDomOverlay className="ar-overlay-root">
              <ARControls
                phase={phase}
                hasSurface={hasSurface}
                anchored={anchored}
                scale={scale}
                selected={selected}
                onPlace={handlePlace}
                onReset={handleReset}
                onScale={handleScale}
                onTogglePresetScale={handleTogglePresetScale}
                onRotate={handleRotate}
                onCloseInfo={() => setSelectedId(null)}
                onExit={exitAR}
                joystickRef={joystickRef}
                nearInteraction={nearInteraction}
                currentRoom={currentRoom}
                onInspectNear={() => {
                  if (!nearInteraction) return
                  const match = AR_HOTSPOTS.find(
                    (h) => h.interactionId === nearInteraction.id || h.id === nearInteraction.id || h.id === nearInteraction.room,
                  )
                  setSelectedId(match ? match.id : nearInteraction.id)
                }}
                onRespawn={() => playerApiRef.current?.respawn()}
              />
            </XRDomOverlay>
          )}
        </XR>
      </Canvas>

      {!session && (
        <div className="ar-intro">
          <section className="ar-intro__card">
            <span className="ar-intro__kicker">RE:JOIN AI · AUGMENTED REALITY</span>
            <h1>Step inside the Scranton branch in 1:1 AR</h1>
            <p>
              Scan the floor around you and place the full-size, 30 × 20 m Dunder Mifflin office
              (2.8 m walls) at real-world 1:1 scale so it surrounds you—or switch to miniature
              tabletop mode anytime.
            </p>

            <div className={`ar-support ar-support--${support.status}`} role="status">
              {support.status === 'checking' && 'Checking AR support on this device…'}
              {support.status === 'supported' &&
                (XR_EMULATED
                  ? '⚠ EMULATED AR (desktop test mode via IWER), not a real ARCore session'
                  : '✓ AR is supported on this device')}
              {support.status === 'unsupported' && support.reason}
            </div>

            {error && (
              <div className="ar-error" role="alert">
                {error}
              </div>
            )}

            <div className="ar-intro__actions">
              <button
                type="button"
                className="ar-btn ar-btn--primary ar-btn--xl"
                onClick={enterAR}
                disabled={!supported || starting}
              >
                {starting ? 'STARTING AR…' : 'ENTER AR EXPERIENCE'}
              </button>
              <button type="button" className="ar-btn ar-btn--ghost ar-btn--xl" onClick={onExploreOffice}>
                Explore 3D Office
              </button>
            </div>

            <ol className="ar-intro__steps">
              <li>Open this page in Chrome on an ARCore-supported Android phone.</li>
              <li>Tap ENTER AR EXPERIENCE and allow camera access.</li>
              <li>Move your phone slowly until the placement ring appears on the floor.</li>
              <li>Tap PLACE OFFICE (1:1) to enter the life-size office in first-person.</li>
              <li>Walk physically or drag the joystick to explore rooms and approach stations.</li>
            </ol>
          </section>
        </div>
      )}
    </div>
  )
}
