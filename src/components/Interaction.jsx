/**
 * Interaction.jsx — Central Interaction Registry, Proximity Detection &
 * 'Press E to interact' prompt (Member 2).
 *
 * Reads coordinates strictly from Member 1's INTERACTION_POINTS (no invented coordinates).
 * Prepared with metadata for Checkpoint 2 stable IDs:
 *   - 'receptionist-desk' (plus Checkpoint 1 'receptionist' fallback)
 *   - 'project-manager-desk'
 *   - 'hr-desk'
 *   - 'tech-desk'
 *   - 'conference-room'
 *   - 'memory-wall'
 *   - 'rejoin-zone'
 */
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { INTERACTION_IDS, INTERACTION_POINTS } from '../scenes/Office'

export const STABLE_INTERACTION_IDS = Object.freeze({
  RECEPTIONIST_DESK: 'receptionist-desk',
  PROJECT_MANAGER_DESK: 'project-manager-desk',
  HR_DESK: 'hr-desk',
  TECH_DESK: 'tech-desk',
  CONFERENCE_ROOM: 'conference-room',
  MEMORY_WALL: 'memory-wall',
  REJOIN_ZONE: 'rejoin-zone',
})

/**
 * Central interaction metadata registry used to enrich Member 1's spatial
 * INTERACTION_POINTS without hard-coding coordinates or AI logic.
 */
export const INTERACTION_REGISTRY = Object.freeze({
  [STABLE_INTERACTION_IDS.RECEPTIONIST_DESK]: {
    id: STABLE_INTERACTION_IDS.RECEPTIONIST_DESK,
    label: 'Receptionist Desk',
    subtitle: 'Branch concierge, visitor check-in & routing',
    accentColor: '#2563eb',
  },
  // Checkpoint 1 compatibility entry until Member 1 & 4 switch ID to 'receptionist-desk'
  [INTERACTION_IDS.RECEPTIONIST]: {
    id: INTERACTION_IDS.RECEPTIONIST,
    label: 'AI Receptionist',
    subtitle: 'Branch concierge, visitor check-in & routing',
    accentColor: '#2563eb',
  },
  [STABLE_INTERACTION_IDS.PROJECT_MANAGER_DESK]: {
    id: STABLE_INTERACTION_IDS.PROJECT_MANAGER_DESK,
    label: 'Project Manager Desk',
    subtitle: 'Sprint priorities, blockers & delivery status',
    accentColor: '#7c3aed',
  },
  [STABLE_INTERACTION_IDS.HR_DESK]: {
    id: STABLE_INTERACTION_IDS.HR_DESK,
    label: 'HR Desk',
    subtitle: 'People policies, onboarding & branch support',
    accentColor: '#db2777',
  },
  [STABLE_INTERACTION_IDS.TECH_DESK]: {
    id: STABLE_INTERACTION_IDS.TECH_DESK,
    label: 'Tech Desk',
    subtitle: 'System architecture, tickets & engineering handoffs',
    accentColor: '#0284c7',
  },
  [STABLE_INTERACTION_IDS.CONFERENCE_ROOM]: {
    id: STABLE_INTERACTION_IDS.CONFERENCE_ROOM,
    label: 'Conference Room',
    subtitle: 'Live meeting briefs, action items & catch-up',
    accentColor: '#0f766e',
  },
  [STABLE_INTERACTION_IDS.MEMORY_WALL]: {
    id: STABLE_INTERACTION_IDS.MEMORY_WALL,
    label: 'Memory Wall',
    subtitle: 'Shared branch milestones, decisions & team lore',
    accentColor: '#d97706',
  },
  [STABLE_INTERACTION_IDS.REJOIN_ZONE]: {
    id: STABLE_INTERACTION_IDS.REJOIN_ZONE,
    label: 'RE:JOIN Zone',
    subtitle: 'Personalized re-onboarding & context recovery',
    accentColor: '#19c2b0',
  },
})

// Backwards-compatible alias for existing imports
export const INTERACTION_META = INTERACTION_REGISTRY

/**
 * Builds the standardized interaction event payload sent to frontend callbacks.
 * @returns {{ id: string, room: string, label: string, position: [number, number, number] }}
 */
export function createInteractionEvent(target) {
  if (!target) return null
  const meta = INTERACTION_REGISTRY[target.id] || {}
  const pos = Array.isArray(target.position)
    ? target.position
    : Array.isArray(target.approach)
      ? target.approach
      : [0, 0, 0]

  return {
    id: target.id,
    room: target.room || 'workspace',
    label: target.label || meta.label || target.id,
    position: [pos[0], pos[1], pos[2]],
  }
}

function normalizeInteractables(source) {
  const list = Array.isArray(source) ? source : Object.values(source || {})
  return list
    .filter((item) => item && (Array.isArray(item.approach) || Array.isArray(item.position)))
    .map((item) => {
      const meta = INTERACTION_REGISTRY[item.id] || {}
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
  disabled = false,
  onNearestChange,
}) {
  const lastIdRef = useRef(null)
  const pulseRingRef = useRef()
  const items = normalizeInteractables(interactables)

  useFrame(({ clock }) => {
    if (!playerPositionRef?.current) return

    if (disabled) {
      if (lastIdRef.current !== null) {
        lastIdRef.current = null
        if (onNearestChange) onNearestChange(null)
      }
      return
    }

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
 * Visible 'Press E to interact' prompt overlay.
 * Emits a standardized interaction event { id, room, label, position } via onInteract.
 */
export function InteractionPrompt({ target, onInteract, visible = true }) {
  if (!visible || !target) return null

  const meta = INTERACTION_REGISTRY[target.id] || {}
  const label = target.label || meta.label || target.id
  const subtitle = target.subtitle || meta.subtitle || target.description || ''
  const accentColor = target.accentColor || meta.accentColor || '#38bdf8'

  const handleTrigger = () => {
    if (onInteract) onInteract(createInteractionEvent(target))
  }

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
          onClick={handleTrigger}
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
