/**
 * ARExperience.jsx — "Enter AR Experience": First-Person 1:1 Virtual Office in WebXR
 * (Google ARCore via Chrome on Android) connected to all 5 AI assistants and 3 office zones.
 *
 * The desktop 3D office (App.jsx) is untouched; this route mounts its own <Canvas>.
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
import Receptionist from './Receptionist'
import DeskStationPanel from './DeskStationPanel'
import ConferenceMeetingPanel from './ConferenceMeetingPanel'
import RejoinZone from './RejoinZone'
import MemoryWall from './MemoryWall'
import { createInteractionEvent, resolveInteractionId } from './Interaction'
import { getInteractionPoint } from '../scenes/Office'
import '../styles/ar.css'

export const XR_EMULATED = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('xr-emulate')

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

const AR_PANEL_BY_ID = {
  'receptionist-desk': 'receptionist-desk',
  'project-manager-desk': 'project-manager-desk',
  'hr-desk': 'hr-desk',
  'tech-desk': 'tech-desk',
  'meeting-assistant-desk': 'meeting-assistant-desk',
  'conference-room': 'conference-room',
  'rejoin-zone': 'rejoin-zone',
  'memory-wall': 'memory-wall',
}

const AR_RECEPTION_TARGETS = {
  reception: { zoneId: 'receptionist-desk', coords: [-9.9, 0, 5.3] },
  'conference-a': { zoneId: 'conference-room', coords: [-7.1, 0, -2.5] },
  'conference-b': { zoneId: 'conference-room', coords: [-7.1, 0, -2.5] },
  bullpen: { zoneId: 'rejoin-zone', coords: [0, 0, 6.5] },
  'michaels-office': { zoneId: 'project-manager-desk', coords: [10.1, 0, -4.8] },
  'break-room': { zoneId: 'office', coords: [8.2, 0, 5.0] },
}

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
  const [activePanel, setActivePanel] = useState(null)
  const [activeInteractionEvent, setActiveInteractionEvent] = useState(null)
  const apiRef = useRef(null)
  const playerApiRef = useRef(null)
  const joystickRef = useRef({ x: 0, y: 0 })
  const [nearInteraction, setNearInteraction] = useState(null)
  const [currentRoom, setCurrentRoom] = useState(null)

  const closePanel = useCallback(() => {
    setActivePanel(null)
    setActiveInteractionEvent(null)
  }, [])

  const handleOpenPanel = useCallback((targetOrId) => {
    const rawId = typeof targetOrId === 'string' ? targetOrId : targetOrId?.id
    const canonicalId = resolveInteractionId(rawId)
    const panelId = AR_PANEL_BY_ID[canonicalId]
    if (!panelId) return

    const payload =
      typeof targetOrId === 'object' && targetOrId !== null
        ? createInteractionEvent({ ...targetOrId, id: canonicalId })
        : createInteractionEvent(canonicalId)

    setSelectedId(null)
    setActiveInteractionEvent(payload)
    setActivePanel(panelId)
  }, [])

  const handleARReceptionNavigate = useCallback(
    (roomId) => {
      closePanel()
      const target = AR_RECEPTION_TARGETS[roomId]
      if (!target) return
      const pt = getInteractionPoint(target.zoneId)
      const coords = pt?.approach || target.coords
      if (Array.isArray(coords) && coords.length >= 3) {
        playerApiRef.current?.teleportTo?.(coords[0], coords[2])
      }
    },
    [closePanel],
  )

  useEffect(() => {
    window.__arPlayerPosition = () => playerApiRef.current?.getPosition() ?? null
    window.__arOpenStation = (id) => handleOpenPanel(id)
    window.__arDebug = () => ({
      phase,
      scale,
      rotation,
      hasSurface,
      anchored,
      activePanel,
      currentRoom,
      nearInteraction,
      joystick: { ...joystickRef.current },
      player: playerApiRef.current?.getDebugState?.() ?? null,
    })
    return () => {
      delete window.__arPlayerPosition
      delete window.__arOpenStation
      delete window.__arDebug
    }
  }, [phase, scale, rotation, hasSurface, anchored, activePanel, currentRoom, nearInteraction, handleOpenPanel])

  const resetState = useCallback(() => {
    setPhase('scanning')
    setHasSurface(false)
    setAnchored(false)
    setSelectedId(null)
    setNearInteraction(null)
    setCurrentRoom(null)
    setActivePanel(null)
    setActiveInteractionEvent(null)
  }, [])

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
        camera={{ position: [0, 1.9, 2.9], fov: 45, near: 0.05, far: 100 }}
      >
        <XR store={xrStore}>
          <ARPlacement
            phase={phase}
            scale={scale}
            rotation={rotation}
            selectedId={selectedId}
            panelOpen={Boolean(activePanel)}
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
                panelOpen={Boolean(activePanel)}
                activePanel={activePanel}
                onPlace={handlePlace}
                onReset={handleReset}
                onScale={handleScale}
                onTogglePresetScale={handleTogglePresetScale}
                onRotate={handleRotate}
                onCloseInfo={() => setSelectedId(null)}
                onOpenStation={handleOpenPanel}
                onExit={exitAR}
                joystickRef={joystickRef}
                nearInteraction={nearInteraction}
                currentRoom={currentRoom}
                onInspectNear={() => {
                  if (nearInteraction) handleOpenPanel(nearInteraction)
                }}
                onRespawn={() => playerApiRef.current?.respawn()}
              />

              {activePanel && (
                <div
                  className={`ar-panel-host ${activePanel === 'rejoin-zone' ? 'ar-panel-host--docked' : ''}`}
                  data-ar-ui
                >
                  <MemoryWall isOpen={activePanel === 'memory-wall'} onClose={closePanel} />
                  <Receptionist
                    isOpen={activePanel === 'receptionist-desk'}
                    onClose={closePanel}
                    onNavigate={handleARReceptionNavigate}
                  />
                  <RejoinZone
                    isOpen={activePanel === 'rejoin-zone'}
                    onClose={closePanel}
                    onReturn={closePanel}
                    variant="ar"
                  />
                  <ConferenceMeetingPanel
                    isOpen={activePanel === 'conference-room'}
                    onClose={closePanel}
                    onSwitchPanel={handleOpenPanel}
                    interactionEvent={activeInteractionEvent}
                  />
                  <DeskStationPanel
                    stationId={activePanel}
                    isOpen={
                      activePanel === 'project-manager-desk' ||
                      activePanel === 'hr-desk' ||
                      activePanel === 'tech-desk' ||
                      activePanel === 'meeting-assistant-desk'
                    }
                    onClose={closePanel}
                    interactionEvent={activeInteractionEvent}
                  />
                </div>
              )}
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
              <li>Turn your phone to look, use the joystick to walk, and open any AI colleague.</li>
            </ol>
          </section>
        </div>
      )}
    </div>
  )
}
