/**
 * Interaction.jsx — Proximity detection & 'Press E to interact' prompt (Member 2).
 *
 * Wired directly to Member 1's INTERACTION_POINTS and INTERACTION_IDS:
 *   - 'receptionist'
 *   - 'conference-room'
 *   - 'memory-wall'
 *   - 'rejoin-zone'
 *
 * USAGE (Member 4):
 *   Inside <Canvas>:
 *     <Interaction
 *       playerPositionRef={playerPositionRef}
 *       activeTargetId={nearest?.id ?? null}
 *       onNearestChange={setNearest}
 *     />
 *   Outside <Canvas> (HUD overlay):
 *     <InteractionPrompt
 *       target={nearest}
 *       visible={!activePanel && Boolean(nearest)}
 *       onInteract={(target) => setActivePanel(target.id)}
 *     />
 */
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { INTERACTION_IDS, INTERACTION_POINTS } from '../scenes/Office'

export const INTERACTION_META = {
  [INTERACTION_IDS.RECEPTIONIST]: {
    label: 'AI Receptionist',
    subtitle: 'Branch concierge, visitor check-in & routing',
    accentColor: '#2563eb',
  },
  [INTERACTION_IDS.CONFERENCE_ROOM]: {
    label: 'Conference Room',
    subtitle: 'Live meeting briefs, action items & catch-up',
    accentColor: '#0f766e',
  },
  [INTERACTION_IDS.MEMORY_WALL]: {
    label: 'Memory Wall',
    subtitle: 'Shared branch milestones, decisions & team lore',
    accentColor: '#d97706',
  },
  [INTERACTION_IDS.REJOIN_ZONE]: {
    label: 'RE:JOIN Zone',
    subtitle: 'Personalized re-onboarding & context recovery',
    accentColor: '#19c2b0',
  },
}

function normalizeInteractables(source) {
  const list = Array.isArray(source) ? source : Object.values(source || {})
  return list.map((item) => {
    const meta = INTERACTION_META[item.id] || {}
    return {
      ...item,
      label: item.label || meta.label || item.id,
      subtitle: item.subtitle || meta.subtitle || item.description || '',
      accentColor: item.accentColor || meta.accentColor || '#f0c419',
      anchor: item.approach || item.position,
    }
  })
}

/**
 * Pure proximity helper matching Member 1's `getNearbyInteraction` contract
 * (checks distance to `approach` when defined, otherwise `position`).
 */
export function findNearestInteractable(playerPos, interactables = INTERACTION_POINTS) {
  if (!playerPos) return null

  const items = normalizeInteractables(interactables)
  let nearest = null
  let bestDistSq = Infinity

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i]
    const [ax, , az] = item.anchor
    const dx = playerPos.x - ax
    const dz = playerPos.z - az
    const distSq = dx * dx + dz * dz
    const maxRadius = item.radius ?? 2.5

    if (distSq <= maxRadius * maxRadius && distSq < bestDistSq) {
      bestDistSq = distSq
      nearest = item
    }
  }

  return nearest
}

export default function Interaction({
  playerPositionRef,
  interactables = INTERACTION_POINTS,
  activeTargetId = null,
  onNearestChange,
}) {
  const lastIdRef = useRef(null)
  const pulseRingRef = useRef()
  const items = normalizeInteractables(interactables)

  useFrame(({ clock }) => {
    if (!playerPositionRef?.current) return

    const nearest = findNearestInteractable(playerPositionRef.current, items)
    const nextId = nearest ? nearest.id : null

    if (nextId !== lastIdRef.current) {
      lastIdRef.current = nextId
      if (onNearestChange) onNearestChange(nearest)
    }

    if (pulseRingRef.current && nearest) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 4.5) * 0.08
      pulseRingRef.current.scale.set(s, s, 1)
    }
  })

  const activeItem = items.find((item) => item.id === activeTargetId)

  return (
    <group name="interaction-markers">
      {items.map((item) => {
        const isActive = item.id === activeTargetId
        const [ax, , az] = item.anchor
        return (
          <mesh
            key={item.id}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[ax, 0.025, az]}
          >
            <ringGeometry args={[0.55, 0.7, 28]} />
            <meshBasicMaterial
              color={item.accentColor}
              transparent
              opacity={isActive ? 0.9 : 0.3}
            />
          </mesh>
        )
      })}

      {activeItem && (
        <mesh
          ref={pulseRingRef}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[activeItem.anchor[0], 0.032, activeItem.anchor[2]]}
        >
          <ringGeometry args={[0.85, 1.05, 32]} />
          <meshBasicMaterial color={activeItem.accentColor} transparent opacity={0.8} />
        </mesh>
      )}
    </group>
  )
}

/**
 * Visible 'Press E to interact' prompt overlay with self-contained inline styles
 * so it works out of the box even before Member 4 adds custom HUD CSS.
 */
export function InteractionPrompt({ target, onInteract, visible = true }) {
  if (!visible || !target) return null

  const meta = INTERACTION_META[target.id] || {}
  const label = target.label || meta.label || target.id
  const subtitle = target.subtitle || meta.subtitle || target.description || ''
  const accentColor = target.accentColor || meta.accentColor || '#38bdf8'

  return (
    <div
      className="interaction-prompt"
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        bottom: '28px',
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        alignItems: 'center',
        gap: '14px',
        padding: '12px 18px',
        borderRadius: '14px',
        background: 'rgba(15, 23, 42, 0.92)',
        color: '#f8fafc',
        border: `1px solid ${accentColor}`,
        boxShadow: '0 12px 30px rgba(0, 0, 0, 0.4)',
        zIndex: 50,
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <span
        style={{
          width: '12px',
          height: '12px',
          borderRadius: '999px',
          backgroundColor: accentColor,
          flexShrink: 0,
        }}
      />
      <div>
        <div style={{ fontSize: '14px', fontWeight: 700 }}>
          Press{' '}
          <kbd
            style={{
              display: 'inline-block',
              padding: '2px 7px',
              borderRadius: '5px',
              background: '#1e293b',
              border: '1px solid #475569',
              fontFamily: 'monospace',
              fontSize: '12px',
            }}
          >
            E
          </kbd>{' '}
          to interact
        </div>
        <div style={{ fontSize: '12px', color: '#cbd5e1', marginTop: '2px' }}>
          {label}
          {subtitle ? ` — ${subtitle}` : ''}
        </div>
      </div>
      {onInteract && (
        <button
          type="button"
          onClick={() => onInteract(target)}
          style={{
            padding: '7px 12px',
            borderRadius: '8px',
            border: 'none',
            background: accentColor,
            color: '#ffffff',
            fontSize: '12px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Open [E]
        </button>
      )}
    </div>
  )
}
