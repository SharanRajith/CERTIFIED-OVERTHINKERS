import React, { useCallback, useMemo, useRef, useState } from 'react';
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
  getRoomAt,
  getInteractionPoint,
} from './scenes/Office';
import Player from './components/Player';
import Camera from './components/Camera';
import { useControls } from './components/Controls';
import Interaction, { InteractionPrompt } from './components/Interaction';
import Navigation from './components/Navigation';
import HUD from './components/HUD';
import LoadingScreen from './components/LoadingScreen';
import MemoryWall from './components/MemoryWall';
import Receptionist from './components/Receptionist';
import RejoinZone from './components/RejoinZone';
import {
  EMPLOYEE_PROFILE,
  MEMORY_WALL_ITEMS,
  OFFICE_ZONES,
  REJOIN_MEETINGS,
} from './data/meetingData';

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
  reception: 'receptionist',
  conference: 'conference-room',
};

function formatRoomLabel(room) {
  if (!room) return 'Virtual Branch';
  if (typeof room === 'string') return room;
  return room.label || room.id || 'Virtual Branch';
}

export default function App() {
  const [screen, setScreen] = useState('landing'); // 'landing' | 'loading' | 'office'
  const [activeZone, setActiveZone] = useState('office');
  const [activePanel, setActivePanel] = useState(null);
  const [nearestInteractable, setNearestInteractable] = useState(null);
  const [currentRoom, setCurrentRoom] = useState(() =>
    formatRoomLabel(getRoomAt(SPAWN_POINT[0], SPAWN_POINT[2]))
  );
  const [playerPosition, setPlayerPosition] = useState(SPAWN_POINT);
  const [showHelp, setShowHelp] = useState(false);

  const [memories, setMemories] = useState(MEMORY_WALL_ITEMS);
  const [meetings, setMeetings] = useState(REJOIN_MEETINGS);
  const [caughtUpIds, setCaughtUpIds] = useState([]);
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

  const pendingSyncCount = useMemo(
    () => meetings.filter((m) => !caughtUpIds.includes(m.id)).length,
    [meetings, caughtUpIds]
  );

  const handleSelectZone = useCallback(
    (rawZoneId) => {
      const zoneId = ZONE_ALIASES[rawZoneId] || rawZoneId;
      const zone = OFFICE_ZONES[zoneId];
      if (!zone) return;

      setShowHelp(false);
      setActiveZone(zoneId);
      setActivePanel(zone.panel || null);

      const interactionPt = getInteractionPoint(zoneId);
      const targetCoords = interactionPt?.approach || interactionPt?.position;
      if (Array.isArray(targetCoords) && targetCoords.length >= 3) {
        playerPositionRef.current.set(targetCoords[0], 0, targetCoords[2]);
        setPlayerPosition([
          Number(targetCoords[0].toFixed(2)),
          0,
          Number(targetCoords[2].toFixed(2)),
        ]);
        setCurrentRoom(formatRoomLabel(getRoomAt(targetCoords[0], targetCoords[2])));
      }

      if (zoneId === 'conference-room') {
        addToast('Focused Conference Room — opening RE:JOIN sync briefs.', 'info');
      }
    },
    [addToast]
  );

  const isControlsDisabled = screen !== 'office' || Boolean(activePanel) || showHelp;

  const { keysRef, cameraStateRef, isDragging, bindPointerHandlers, resetCamera } =
    useControls({
      disabled: isControlsDisabled,
      onInteract: () => {
        if (nearestInteractable) {
          handleSelectZone(nearestInteractable.id);
        }
      },
      onEscape: () => {
        if (showHelp) {
          setShowHelp(false);
        } else if (activePanel) {
          setActivePanel(null);
        }
      },
    });

  const handleNavigateZone = useCallback(
    (rawZoneId) => {
      const zoneId = ZONE_ALIASES[rawZoneId] || rawZoneId;
      if (zoneId === 'office') {
        setShowHelp(false);
        setActivePanel(null);
        setActiveZone('office');
        resetCamera();
        return;
      }
      handleSelectZone(zoneId);
    },
    [handleSelectZone, resetCamera]
  );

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

  const handleAddMemory = useCallback((newMemory) => {
    setMemories((prev) => [newMemory, ...prev]);
  }, []);

  const handleTogglePin = useCallback((memoryId) => {
    setMemories((prev) =>
      prev.map((item) =>
        item.id === memoryId ? { ...item, pinned: !item.pinned } : item
      )
    );
  }, []);

  const handleMarkCaughtUp = useCallback((meetingId) => {
    setCaughtUpIds((prev) =>
      prev.includes(meetingId) ? prev : [...prev, meetingId]
    );
  }, []);

  const handleToggleActionItem = useCallback((meetingId, actionId) => {
    setMeetings((prev) =>
      prev.map((mtg) =>
        mtg.id !== meetingId
          ? mtg
          : {
              ...mtg,
              actionItems: mtg.actionItems.map((act) =>
                act.id === actionId ? { ...act, done: !act.done } : act
              ),
            }
      )
    );
  }, []);

  const handlePinBriefToMemory = useCallback(
    (meeting) => {
      const alreadyExists = memories.some(
        (m) => m.title === `Recap: ${meeting.title}`
      );
      if (alreadyExists) {
        addToast('This meeting brief is already pinned on the Memory Wall.', 'info');
        return;
      }

      handleAddMemory({
        id: `mem-${Date.now()}`,
        title: `Recap: ${meeting.title}`,
        category: 'Decision',
        author: 'RE:JOIN AI + Michael Scott',
        date: 'Just now',
        tags: ['Meeting Recap', meeting.room],
        pinned: true,
        summary: meeting.aiSummary,
        impact: meeting.keyDecisions[0] || 'Synced from RE:JOIN Zone.',
      });
      addToast(`Pinned "${meeting.title}" to the Memory Wall.`, 'success');
    },
    [memories, handleAddMemory, addToast]
  );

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
                  catch up on missed meetings in 30 seconds.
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
                    <span>Live visitor queue &amp; instant branch routing</span>
                  </div>
                  <div className="pillar-card">
                    <strong>Memory Wall</strong>
                    <span>Searchable Q4 decisions &amp; cultural lore</span>
                  </div>
                  <div className="pillar-card">
                    <strong>RE:JOIN AI Pod</strong>
                    <span>30-sec catch-ups when rejoining mid-meeting</span>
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
                    <strong>5 / 6 Teammates Online</strong>
                  </div>
                  <div className="metric-tile">
                    <span>Pending RE:JOIN Briefs</span>
                    <strong>{pendingSyncCount} Meetings Ready</strong>
                  </div>
                  <div className="metric-tile">
                    <span>Assigned Location</span>
                    <strong>{EMPLOYEE_PROFILE.location}</strong>
                  </div>
                  <div className="metric-tile">
                    <span>Next Live Event</span>
                    <strong>1:30 PM Client Pitch</strong>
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

                {/* Member 1: 3D Office Environment (ground, rooms, furniture, lighting) */}
                <Office
                  cutaway
                  showCeilingLights
                  withLighting
                  shadows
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
            onToggleHelp={() => setShowHelp((prev) => !prev)}
            onExit={handleExitToLanding}
          />

          <HUD
            employee={EMPLOYEE_PROFILE}
            activeZone={activeZone}
            nearbyZone={null}
            currentRoom={currentRoom}
            playerPosition={playerPosition}
            onOpenZone={handleNavigateZone}
          />

          <InteractionPrompt
            target={nearestInteractable}
            visible={!activePanel && !showHelp && Boolean(nearestInteractable)}
            onInteract={(target) => handleSelectZone(target.id)}
          />

          {/* Feature Panels */}
          {activePanel === 'memory-wall' ? (
            <div className="panel-backdrop" onClick={() => setActivePanel(null)}>
              <div className="panel-slot" onClick={(e) => e.stopPropagation()}>
                <MemoryWall
                  memories={memories}
                  onAddMemory={handleAddMemory}
                  onTogglePin={handleTogglePin}
                  onClose={() => setActivePanel(null)}
                  onNotify={addToast}
                />
              </div>
            </div>
          ) : null}

          {activePanel === 'reception' ? (
            <div className="panel-backdrop" onClick={() => setActivePanel(null)}>
              <div className="panel-slot" onClick={(e) => e.stopPropagation()}>
                <Receptionist
                  pendingSyncCount={pendingSyncCount}
                  onNavigateZone={handleNavigateZone}
                  onClose={() => setActivePanel(null)}
                  onNotify={addToast}
                />
              </div>
            </div>
          ) : null}

          {activePanel === 'rejoin-zone' ? (
            <div className="panel-backdrop" onClick={() => setActivePanel(null)}>
              <div className="panel-slot panel-slot--wide" onClick={(e) => e.stopPropagation()}>
                <RejoinZone
                  meetings={meetings}
                  caughtUpIds={caughtUpIds}
                  onMarkCaughtUp={handleMarkCaughtUp}
                  onToggleActionItem={handleToggleActionItem}
                  onPinBriefToMemory={handlePinBriefToMemory}
                  onClose={() => setActivePanel(null)}
                  onNotify={addToast}
                />
              </div>
            </div>
          ) : null}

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
                        <kbd>E</kbd> — Interact when near Reception, Memory Wall, RE:JOIN
                        Zone, or Conference Room.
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
                        onClick={() => handleNavigateZone('receptionist')}
                      >
                        <strong>Reception Desk</strong>
                        <span>Ask Pam Beesly AI, view visitors &amp; staff status</span>
                      </button>
                      <button
                        type="button"
                        className="help-station-btn"
                        onClick={() => handleNavigateZone('memory-wall')}
                      >
                        <strong>Memory Wall</strong>
                        <span>Search &amp; pin Q4 branch decisions and lore</span>
                      </button>
                      <button
                        type="button"
                        className="help-station-btn"
                        onClick={() => handleNavigateZone('rejoin-zone')}
                      >
                        <strong>RE:JOIN Zone</strong>
                        <span>30-sec AI catch-up briefs &amp; action items</span>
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
