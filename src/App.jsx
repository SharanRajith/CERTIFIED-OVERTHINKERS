import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  AlertTriangle,
  Info,
  Radio,
  Sparkles,
  ShieldCheck,
  X,
  Keyboard,
  Compass,
} from 'lucide-react';
import Office, {
  SPAWN_POINT,
  SPAWN_YAW,
  COLLIDERS,
  OFFICE_BOUNDS,
  INTERACTION_POINTS,
  collides,
  getRoomAt,
  getInteractionPoint,
} from './scenes/Office';
import Player from './components/Player';
import Camera from './components/Camera';
import { useControls } from './components/Controls';
import Interaction, {
  InteractionPrompt,
  createInteractionEvent,
  resolveInteractionId,
} from './components/Interaction';
import Navigation from './components/Navigation';
import HUD from './components/HUD';
import LoadingScreen from './components/LoadingScreen';
import MemoryWall from './components/MemoryWall';
import Receptionist from './components/Receptionist';
import RejoinZone from './components/RejoinZone';
import ConferenceMeetingPanel from './components/ConferenceMeetingPanel';
import DeskStationPanel from './components/DeskStationPanel';
import { EMPLOYEE_PROFILE, OFFICE_ZONES } from './data/meetingData';
import { MISSED_EVENTS } from './data/rejoinData';
import { getRoom as getReceptionistRoom } from './services/receptionistService';

class SceneErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="scene-fallback">
          <div className="glass-card scene-fallback__card">
            <h2>3D WebGL View Unavailable</h2>
            <p>
              Your environment does not support WebGL rendering, but you can still use
              every interactive RE:JOIN AI zone via the top navigation bar.
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const ZONE_ALIASES = {
  reception: 'receptionist-desk',
  receptionist: 'receptionist-desk',
  conference: 'conference-room',
};

const CANONICAL_PANEL_BY_ID = {
  'receptionist-desk': 'receptionist-desk',
  'project-manager-desk': 'project-manager-desk',
  'hr-desk': 'hr-desk',
  'tech-desk': 'tech-desk',
  'meeting-assistant-desk': 'meeting-assistant-desk',
  'conference-room': 'conference-room',
  'rejoin-zone': 'rejoin-zone',
  'memory-wall': 'memory-wall',
};

function normalizeCanonicalId(rawId) {
  if (!rawId) return null;
  const aliased = ZONE_ALIASES[rawId] || rawId;
  return resolveInteractionId(aliased);
}

/**
 * Maps Member 3 receptionistService roomIds to Member 1's 5-room 3D floorplan.
 * Unsupported rooms (e.g. 'annex') are intentionally omitted rather than invented.
 */
const RECEPTION_ROOM_TARGETS = {
  reception: { zoneId: 'receptionist-desk', coords: [-9.9, 0, 5.3], label: 'Reception' },
  'conference-a': { zoneId: 'conference-room', coords: [-7.1, 0, -2.5], label: 'Conference Room' },
  'conference-b': { zoneId: 'conference-room', coords: [-7.1, 0, -2.5], label: 'Conference Room' },
  bullpen: { zoneId: 'rejoin-zone', coords: [0, 0, 6.5], label: 'Main Workspace' },
  'michaels-office': { zoneId: 'project-manager-desk', coords: [10.1, 0, -4.8], label: 'Manager Cabin' },
  'break-room': { zoneId: 'office', coords: [8.2, 0, 5.0], label: 'Break Area' },
};

function formatRoomLabel(room) {
  if (!room) return 'Virtual Branch';
  if (typeof room === 'string') return room;
  return room.label || room.id || 'Virtual Branch';
}

export default function App() {
  const [screen, setScreen] = useState('landing'); // 'landing' | 'loading' | 'office'
  const [activeZone, setActiveZone] = useState('office');
  const [activePanel, setActivePanel] = useState(null); // one canonical panel ID at a time, or null
  const [activeInteractionEvent, setActiveInteractionEvent] = useState(null);
  const [nearestInteractable, setNearestInteractable] = useState(null);
  const [currentRoom, setCurrentRoom] = useState(() =>
    formatRoomLabel(getRoomAt(SPAWN_POINT[0], SPAWN_POINT[2]))
  );
  const [playerPosition, setPlayerPosition] = useState(SPAWN_POINT);
  const [showHelp, setShowHelp] = useState(false);
  const [hasRejoinedSession, setHasRejoinedSession] = useState(false);
  const [toasts, setToasts] = useState([]);

  // Shared 3D player position ref for Member 2's Player, Camera & Interaction
  const playerPositionRef = useRef(new THREE.Vector3(...SPAWN_POINT));
  const lastHudSyncRef = useRef(0);

  const addToast = useCallback((message, type = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const closePanel = useCallback(() => {
    setActivePanel(null);
    setActiveInteractionEvent(null);
  }, []);

  const moveAvatarTo = useCallback((x, z) => {
    if (collides(x, z, 0.3)) return false;
    playerPositionRef.current.set(x, 0, z);
    setPlayerPosition([Number(x.toFixed(2)), 0, Number(z.toFixed(2))]);
    setCurrentRoom(formatRoomLabel(getRoomAt(x, z)));
    return true;
  }, []);

  /**
   * Opens the panel for an interaction event or canonical ID WITHOUT teleporting
   * the player. Only one panel can be open at a time.
   */
  const handleOpenInteraction = useCallback((targetOrId) => {
    const rawId = typeof targetOrId === 'string' ? targetOrId : targetOrId?.id;
    const canonicalId = normalizeCanonicalId(rawId);
    if (!canonicalId) return;

    const panelId = CANONICAL_PANEL_BY_ID[canonicalId];
    if (!panelId) return;

    const payload =
      typeof targetOrId === 'object' && targetOrId !== null
        ? createInteractionEvent({ ...targetOrId, id: canonicalId })
        : createInteractionEvent(canonicalId);

    setShowHelp(false);
    setActiveZone(canonicalId);
    setActiveInteractionEvent(payload);
    setActivePanel(panelId);
  }, []);

  /**
   * Explicit top-nav / Help jump: relocates the avatar to the zone's safe approach
   * point (when defined) and opens its panel.
   */
  const handleSelectZone = useCallback(
    (rawZoneId) => {
      const zoneId = normalizeCanonicalId(rawZoneId);
      const zone = OFFICE_ZONES[zoneId];
      if (!zone) return;

      const interactionPt = getInteractionPoint(zoneId);
      const targetCoords = interactionPt?.approach || interactionPt?.position;
      if (Array.isArray(targetCoords) && targetCoords.length >= 3) {
        moveAvatarTo(targetCoords[0], targetCoords[2]);
      }

      handleOpenInteraction(zoneId);

      if (zoneId === 'conference-room') {
        addToast('Conference Room — opened live meeting interface.', 'info');
      }
    },
    [addToast, handleOpenInteraction, moveAvatarTo]
  );

  const handleReceptionNavigate = useCallback(
    (roomId) => {
      closePanel();
      const target = RECEPTION_ROOM_TARGETS[roomId];
      if (!target) {
        const roomMeta = getReceptionistRoom(roomId);
        addToast(
          `${roomMeta?.name || roomId} is not modeled in this 5-room 3D floorplan yet.`,
          'warning'
        );
        return;
      }

      setActiveZone(target.zoneId);
      const pt = getInteractionPoint(target.zoneId);
      const coords = pt?.approach || target.coords;
      moveAvatarTo(coords[0], coords[2]);
      addToast(`Navigated to ${target.label}.`, 'success');
    },
    [closePanel, moveAvatarTo, addToast]
  );

  const handleRejoinReturn = useCallback(() => {
    setHasRejoinedSession(true);
    setActiveZone('office');
    addToast('Rejoined the live Scranton workspace!', 'success');
  }, [addToast]);

  const isControlsDisabled = screen !== 'office' || Boolean(activePanel) || showHelp;

  useEffect(() => {
    if (screen !== 'office') return undefined;
    const handleStationInteraction = (event) => {
      if (isControlsDisabled) return;
      const payload = event?.detail;
      if (!payload?.id) return;
      handleOpenInteraction(payload);
    };
    window.addEventListener('station-interaction', handleStationInteraction);
    return () =>
      window.removeEventListener('station-interaction', handleStationInteraction);
  }, [screen, isControlsDisabled, handleOpenInteraction]);

  const { keysRef, cameraStateRef, isDragging, bindPointerHandlers, resetCamera } =
    useControls({
      disabled: isControlsDisabled,
      onInteract: () => {
        if (!isControlsDisabled && nearestInteractable) {
          handleOpenInteraction(createInteractionEvent(nearestInteractable));
        }
      },
      onEscape: () => {
        if (showHelp) {
          setShowHelp(false);
        } else if (activePanel) {
          closePanel();
        }
      },
    });

  const handleNavigateZone = useCallback(
    (rawZoneId) => {
      const zoneId = normalizeCanonicalId(rawZoneId);
      if (zoneId === 'office') {
        setShowHelp(false);
        closePanel();
        setActiveZone('office');
        resetCamera();
        return;
      }
      handleSelectZone(zoneId);
    },
    [closePanel, handleSelectZone, resetCamera]
  );

  const handleToggleHelp = useCallback(() => {
    setActivePanel(null);
    setActiveInteractionEvent(null);
    setShowHelp((prev) => !prev);
  }, []);

  const handlePlayerMove = useCallback((x, z) => {
    const now = performance.now();
    if (now - lastHudSyncRef.current < 90) return;
    lastHudSyncRef.current = now;
    setPlayerPosition([Number(x.toFixed(2)), 0, Number(z.toFixed(2))]);
  }, []);

  const handleRoomChange = useCallback((room) => {
    setCurrentRoom(formatRoomLabel(room));
  }, []);

  const handleEnterBranch = () => {
    playerPositionRef.current.set(...SPAWN_POINT);
    setPlayerPosition(SPAWN_POINT);
    setCurrentRoom(formatRoomLabel(getRoomAt(SPAWN_POINT[0], SPAWN_POINT[2])));
    setNearestInteractable(null);
    resetCamera();
    setScreen('loading');
  };

  const handleLoadingComplete = useCallback(() => {
    setScreen('office');
    addToast(
      `Signed in as ${EMPLOYEE_PROFILE.name} (${EMPLOYEE_PROFILE.role}).`,
      'success'
    );
  }, [addToast]);

  const handleExitToLanding = useCallback(() => {
    setActivePanel(null);
    setShowHelp(false);
    setActiveZone('office');
    setNearestInteractable(null);
    playerPositionRef.current.set(...SPAWN_POINT);
    setPlayerPosition(SPAWN_POINT);
    setCurrentRoom(formatRoomLabel(getRoomAt(SPAWN_POINT[0], SPAWN_POINT[2])));
    resetCamera();
    setScreen('landing');
  }, [resetCamera]);

  const pendingSyncCount = hasRejoinedSession ? 0 : MISSED_EVENTS.length;

  return (
    <div className="app-root">
      {/* LANDING SCREEN */}
      {screen === 'landing' ? (
        <main className="landing-screen">
          <div className="landing-bg-grid" />
          <div className="landing-orb landing-orb--blue" />
          <div className="landing-orb landing-orb--violet" />

          <div className="landing-shell">
            <header className="landing-topbar">
              <div className="landing-brand-chip">
                <Sparkles size={14} />
                <span>DUNDER MIFFLIN · SCRANTON VIRTUAL BRANCH</span>
              </div>
              <div className="landing-status-chip">
                <Radio size={13} />
                <span>{EMPLOYEE_PROFILE.status} · AI SPATIAL WORKPLACE</span>
              </div>
            </header>

            <div className="landing-hero-grid">
              <section className="landing-copy">
                <div className="landing-eyebrow">
                  <Building2 size={15} />
                  <span>NEXT-GEN VIRTUAL CORPORATE WORKSPACE</span>
                </div>

                <h1 className="landing-title">RE:JOIN AI</h1>
                <p className="landing-subtitle">THE DUNDER MIFFLINVERSE</p>

                <p className="landing-description">
                  Step into an interactive 3D Scranton branch where spatial presence
                  meets instant AI meeting re-entry. Walk the floor, check in with Pam
                  at Reception, explore institutional decisions on the Memory Wall, and
                  catch up on missed meetings in seconds.
                </p>

                <div className="landing-cta-row">
                  <button
                    type="button"
                    className="enter-branch-btn"
                    onClick={handleEnterBranch}
                  >
                    <span>ENTER THE BRANCH</span>
                    <ArrowRight size={20} />
                  </button>

                  <div className="landing-badge-note">
                    <ShieldCheck size={16} />
                    <span>Badge {EMPLOYEE_PROFILE.badgeCode} Verified</span>
                  </div>
                </div>

                <div className="landing-pillars">
                  <div className="pillar-card">
                    <strong>Pam AI Reception</strong>
                    <span>Conversational office guide &amp; 3D room routing</span>
                  </div>
                  <div className="pillar-card">
                    <strong>Memory Wall</strong>
                    <span>Searchable meeting timeline, decisions &amp; tasks</span>
                  </div>
                  <div className="pillar-card">
                    <strong>RE:JOIN AI Pod</strong>
                    <span>Catch up on missed discussions &amp; rejoin live</span>
                  </div>
                </div>
              </section>

              <aside className="landing-employee-card glass-card">
                <div className="employee-card__header">
                  <div className="employee-card__avatar">MS</div>
                  <div>
                    <span className="employee-card__kicker">ACTIVE EMPLOYEE</span>
                    <h2>{EMPLOYEE_PROFILE.name}</h2>
                    <p>{EMPLOYEE_PROFILE.role}</p>
                  </div>
                  <span className="employee-card__online">
                    <span className="pulse-dot" />
                    {EMPLOYEE_PROFILE.status}
                  </span>
                </div>

                <div className="employee-card__welcome">
                  <Sparkles size={15} />
                  <p>{EMPLOYEE_PROFILE.greeting}</p>
                </div>

                <div className="employee-card__metrics">
                  <div className="metric-tile">
                    <span>Branch Status</span>
                    <strong>5 / 5 Rooms Online</strong>
                  </div>
                  <div className="metric-tile">
                    <span>RE:JOIN Catch-Up</span>
                    <strong>{pendingSyncCount} Missed Events</strong>
                  </div>
                  <div className="metric-tile">
                    <span>Assigned Location</span>
                    <strong>{EMPLOYEE_PROFILE.location}</strong>
                  </div>
                  <div className="metric-tile">
                    <span>Next Live Event</span>
                    <strong>2:00 PM Reviews</strong>
                  </div>
                </div>

                <div className="employee-card__footer">
                  <span>“{EMPLOYEE_PROFILE.mugQuote}”</span>
                  <span>Floor 2 · Scranton, PA</span>
                </div>
              </aside>
            </div>
          </div>
        </main>
      ) : null}

      {/* LOADING TRANSITION SCREEN */}
      <LoadingScreen
        isVisible={screen === 'loading'}
        onComplete={handleLoadingComplete}
      />

      {/* 3D OFFICE WORKSPACE SCREEN */}
      {screen === 'office' ? (
        <div className="office-screen">
          <div
            className={`office-canvas-wrap ${
              isDragging ? 'office-canvas-wrap--dragging' : ''
            }`}
            {...bindPointerHandlers()}
          >
            <SceneErrorBoundary>
              <Canvas
                shadows
                dpr={[1, 2]}
                camera={{
                  position: [-10.5, 4.2, 13.5],
                  fov: 48,
                  near: 0.1,
                  far: 150,
                }}
              >
                <color attach="background" args={['#091124']} />

                {/* Member 1: 3D Office Environment (ground, rooms, furniture, lighting, textures) */}
                <Office
                  cutaway
                  showCeilingLights
                  withLighting
                  shadows
                  reflections
                  showInteractionMarkers={false}
                />

                {/* Member 2: Player, Camera & Interaction */}
                <Player
                  positionRef={playerPositionRef}
                  initialPosition={SPAWN_POINT}
                  initialYaw={SPAWN_YAW}
                  keysRef={keysRef}
                  cameraStateRef={cameraStateRef}
                  colliders={COLLIDERS}
                  bounds={OFFICE_BOUNDS}
                  disabled={isControlsDisabled}
                  onMove={handlePlayerMove}
                  onRoomChange={handleRoomChange}
                />

                <Camera
                  targetRef={playerPositionRef}
                  cameraStateRef={cameraStateRef}
                  keysRef={keysRef}
                  bounds={OFFICE_BOUNDS}
                />

                <Interaction
                  playerPositionRef={playerPositionRef}
                  interactables={INTERACTION_POINTS}
                  activeTargetId={nearestInteractable?.id ?? null}
                  disabled={isControlsDisabled}
                  onNearestChange={setNearestInteractable}
                />
              </Canvas>
            </SceneErrorBoundary>
          </div>

          <Navigation
            activeZone={activeZone}
            activePanel={activePanel}
            showHelp={showHelp}
            pendingSyncCount={pendingSyncCount}
            onNavigateZone={handleNavigateZone}
            onToggleHelp={handleToggleHelp}
            onExit={handleExitToLanding}
          />

          <HUD
            employee={EMPLOYEE_PROFILE}
            activeZone={activeZone}
            nearbyZone={null}
            currentRoom={currentRoom}
            playerPosition={playerPosition}
            onOpenZone={handleOpenInteraction}
          />

          <InteractionPrompt
            target={nearestInteractable}
            visible={!activePanel && !showHelp && Boolean(nearestInteractable)}
            onInteract={handleOpenInteraction}
          />

          {/* Canonical Panel Routing (only one panel open at a time) */}
          <MemoryWall
            isOpen={activePanel === 'memory-wall'}
            onClose={closePanel}
          />

          <Receptionist
            isOpen={activePanel === 'receptionist-desk'}
            onClose={closePanel}
            onNavigate={handleReceptionNavigate}
          />

          <RejoinZone
            isOpen={activePanel === 'rejoin-zone'}
            onClose={closePanel}
            onReturn={handleRejoinReturn}
          />

          <ConferenceMeetingPanel
            isOpen={activePanel === 'conference-room'}
            onClose={closePanel}
            onSwitchPanel={handleOpenInteraction}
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

          {/* Help & Instructions Overlay */}
          {showHelp ? (
            <div className="panel-backdrop" onClick={() => setShowHelp(false)}>
              <section
                className="help-modal glass-panel"
                onClick={(e) => e.stopPropagation()}
                aria-label="Help and Controls"
              >
                <div className="feature-panel__header">
                  <div className="feature-panel__title-group">
                    <div className="feature-panel__icon feature-panel__icon--blue">
                      <Keyboard size={20} />
                    </div>
                    <div>
                      <h2>Branch Guide &amp; Controls</h2>
                      <p>Navigate the Scranton Virtual Branch effortlessly</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="icon-close-btn"
                    onClick={() => setShowHelp(false)}
                    aria-label="Close Help"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="help-grid">
                  <div className="help-box">
                    <h3>
                      <Compass size={15} /> Movement &amp; Camera
                    </h3>
                    <ul>
                      <li>
                        <kbd>W A S D</kbd> or <kbd>Arrow Keys</kbd> — Move camera-relatively
                        around the office floor.
                      </li>
                      <li>
                        <kbd>Shift</kbd> — Sprint across the branch.
                      </li>
                      <li>
                        <strong>Pointer Drag</strong> or <kbd>Q</kbd>/<kbd>R</kbd> — Orbit
                        third-person camera.
                      </li>
                      <li>
                        <strong>Scroll Wheel</strong> — Zoom camera in and out.
                      </li>
                      <li>
                        <kbd>E</kbd> — Interact when near any of the 8 branch stations
                        (Reception, PM, HR, Tech, Sam, Conference, RE:JOIN, Memory Wall).
                      </li>
                      <li>
                        <kbd>Esc</kbd> — Close any open panel or overlay.
                      </li>
                    </ul>
                  </div>

                  <div className="help-box">
                    <h3>
                      <Sparkles size={15} /> Interactive Stations
                    </h3>
                    <div className="help-station-list">
                      <button
                        type="button"
                        className="help-station-btn"
                        onClick={() => handleNavigateZone('receptionist-desk')}
                      >
                        <strong>Reception Desk</strong>
                        <span>Ask Pam Beesly AI &amp; jump directly to rooms</span>
                      </button>
                      <button
                        type="button"
                        className="help-station-btn"
                        onClick={() => handleNavigateZone('conference-room')}
                      >
                        <strong>Conference Room</strong>
                        <span>Open live meeting interface &amp; room schedule</span>
                      </button>
                      <button
                        type="button"
                        className="help-station-btn"
                        onClick={() => handleNavigateZone('rejoin-zone')}
                      >
                        <strong>RE:JOIN Zone</strong>
                        <span>Catch up on missed events &amp; rejoin workspace</span>
                      </button>
                      <button
                        type="button"
                        className="help-station-btn"
                        onClick={() => handleNavigateZone('memory-wall')}
                      >
                        <strong>Memory Wall</strong>
                        <span>Browse meeting timeline, decisions &amp; tasks</span>
                      </button>
                      <button
                        type="button"
                        className="help-station-btn"
                        onClick={() => handleNavigateZone('project-manager-desk')}
                      >
                        <strong>Project Manager Desk</strong>
                        <span>Q4 targets, delivery status &amp; Maya&apos;s priorities</span>
                      </button>
                      <button
                        type="button"
                        className="help-station-btn"
                        onClick={() => handleNavigateZone('hr-desk')}
                      >
                        <strong>HR Desk</strong>
                        <span>Branch policies, onboarding &amp; holiday schedule</span>
                      </button>
                      <button
                        type="button"
                        className="help-station-btn"
                        onClick={() => handleNavigateZone('tech-desk')}
                      >
                        <strong>Tech Support Desk</strong>
                        <span>Branch WiFi, ISP diagnostics &amp; Zara&apos;s IT support</span>
                      </button>
                      <button
                        type="button"
                        className="help-station-btn"
                        onClick={() => handleNavigateZone('meeting-assistant-desk')}
                      >
                        <strong>Meeting Assistant Desk</strong>
                        <span>Meeting summaries, agenda &amp; Sam&apos;s action items</span>
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* GLOBAL TOAST NOTIFICATIONS */}
      {toasts.length > 0 ? (
        <div className="toast-stack" aria-live="polite">
          {toasts.map((toast) => (
            <div key={toast.id} className={`toast-item toast-item--${toast.type}`}>
              {toast.type === 'success' ? (
                <CheckCircle2 size={16} />
              ) : toast.type === 'warning' ? (
                <AlertTriangle size={16} />
              ) : (
                <Info size={16} />
              )}
              <span>{toast.message}</span>
              <button
                type="button"
                className="toast-item__close"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
