/**
 * Interaction.jsx — Central Interaction Registry, Proximity Detection &
 * 'Press E to interact' prompt (Member 2 — Checkpoint 2).
 *
 * Uses Member 1's actual exports from ../scenes/Office:
 *   INTERACTION_IDS, INTERACTION_POINTS, CHECKPOINT2_INTERACTION_IDS,
 *   LEGACY_INTERACTION_ALIASES, resolveInteractionId,
 *   getInteractionPoint, getNearbyInteraction
 *
 * Supports all eight stations:
 *   - receptionist-desk (legacy alias 'receptionist' resolves to 'receptionist-desk')
 *   - project-manager-desk
 *   - hr-desk
 *   - tech-desk
 *   - meeting-assistant-desk (Sam — Meeting Assistant)
 *   - conference-room
 *   - memory-wall
 *   - rejoin-zone
 */
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  INTERACTION_IDS,
  INTERACTION_POINTS,
  CHECKPOINT2_INTERACTION_IDS,
  LEGACY_INTERACTION_ALIASES,
  resolveInteractionId,
  getInteractionPoint,
  getNearbyInteraction,
} from '../scenes/Office'

export const STABLE_INTERACTION_IDS = Object.freeze({
  RECEPTIONIST_DESK: INTERACTION_IDS.RECEPTIONIST_DESK,
  PROJECT_MANAGER_DESK: INTERACTION_IDS.PROJECT_MANAGER_DESK,
  HR_DESK: INTERACTION_IDS.HR_DESK,
  TECH_DESK: INTERACTION_IDS.TECH_DESK,
  MEETING_ASSISTANT_DESK: INTERACTION_IDS.MEETING_ASSISTANT_DESK,
  CONFERENCE_ROOM: INTERACTION_IDS.CONFERENCE_ROOM,
  MEMORY_WALL: INTERACTION_IDS.MEMORY_WALL,
  REJOIN_ZONE: INTERACTION_IDS.REJOIN_ZONE,
})

export {
  CHECKPOINT2_INTERACTION_IDS,
  LEGACY_INTERACTION_ALIASES,
  resolveInteractionId,
  getInteractionPoint,
}

/**
 * Central interaction metadata registry keyed by canonical Checkpoint 2 IDs.
 * Spatial coordinates always come from Member 1's INTERACTION_POINTS.
 */
export const INTERACTION_REGISTRY = Object.freeze({
  [STABLE_INTERACTION_IDS.RECEPTIONIST_DESK]: {
    id: STABLE_INTERACTION_IDS.RECEPTIONIST_DESK,
    label: 'Reception Desk',
    panelId: 'receptionist',
    subtitle: 'Branch concierge, visitor check-in & routing',
    accentColor: '#2563eb',
  },
  [STABLE_INTERACTION_IDS.PROJECT_MANAGER_DESK]: {
    id: STABLE_INTERACTION_IDS.PROJECT_MANAGER_DESK,
    label: 'Project Manager Desk',
    panelId: 'project-manager',
    subtitle: 'Sprint priorities, blockers & delivery status',
    accentColor: '#7c3aed',
  },
  [STABLE_INTERACTION_IDS.HR_DESK]: {
    id: STABLE_INTERACTION_IDS.HR_DESK,
    label: 'HR Desk',
    panelId: 'hr',
    subtitle: 'People policies, onboarding & branch support',
    accentColor: '#db2777',
  },
  [STABLE_INTERACTION_IDS.TECH_DESK]: {
    id: STABLE_INTERACTION_IDS.TECH_DESK,
    label: 'Tech Support Desk',
    panelId: 'tech-support',
    subtitle: 'System architecture, tickets & engineering handoffs',
    accentColor: '#0284c7',
  },
  [STABLE_INTERACTION_IDS.MEETING_ASSISTANT_DESK]: {
    id: STABLE_INTERACTION_IDS.MEETING_ASSISTANT_DESK,
    label: 'Sam',
    panelId: 'meeting-assistant',
    subtitle: 'Meeting Assistant — catch-ups, transcripts & action items',
    accentColor: '#0d6f66',
  },
  [STABLE_INTERACTION_IDS.CONFERENCE_ROOM]: {
    id: STABLE_INTERACTION_IDS.CONFERENCE_ROOM,
    label: 'Conference Room',
    panelId: 'conference-room',
    subtitle: 'Live meeting briefs, action items & catch-up',
    accentColor: '#0f766e',
  },
  [STABLE_INTERACTION_IDS.MEMORY_WALL]: {
    id: STABLE_INTERACTION_IDS.MEMORY_WALL,
    label: 'Memory Wall',
    panelId: 'memory-wall',
    subtitle: 'Shared branch milestones, decisions & team lore',
    accentColor: '#d97706',
  },
  [STABLE_INTERACTION_IDS.REJOIN_ZONE]: {
    id: STABLE_INTERACTION_IDS.REJOIN_ZONE,
    label: 'RE:JOIN Zone',
    panelId: 'rejoin-zone',
    subtitle: 'Personalized re-onboarding & context recovery',
    accentColor: '#19c2b0',
  },
})

// Backward-compatible alias for earlier imports
export const INTERACTION_META = INTERACTION_REGISTRY

/**
 * Resolves any interaction point or ID (including legacy 'receptionist')
 * into a standardized event payload with canonical ID:
 *   { id, room, label, position }
 */
export function createInteractionEvent(targetOrId) {
  if (!targetOrId) return null

  const rawId = typeof targetOrId === 'string' ? targetOrId : targetOrId.id
  const canonicalId = resolveInteractionId(rawId)
  const officePoint = getInteractionPoint(canonicalId)
  const meta = INTERACTION_REGISTRY[canonicalId] || {}
  const targetObj = typeof targetOrId === 'object' ? targetOrId : {}

  const pos =
    (Array.isArray(officePoint?.position) && officePoint.position) ||
    (Array.isArray(targetObj.position) && targetObj.position) ||
    (Array.isArray(officePoint?.approach) && officePoint.approach) ||
    (Array.isArray(targetObj.approach) && targetObj.approach) ||
    [0, 0, 0]

  return {
    id: canonicalId,
    room: officePoint?.room || targetObj.room || 'workspace',
    label: meta.label || officePoint?.label || targetObj.label || canonicalId,
    position: [pos[0], pos[1], pos[2]],
  }
}

function enrichPoint(point) {
  if (!point) return null
  const canonicalId = resolveInteractionId(point.id)
  const meta = INTERACTION_REGISTRY[canonicalId] || {}
  return {
    ...point,
    id: canonicalId,
    label: meta.label || point.label || canonicalId,
    panelId: meta.panelId || canonicalId,
    subtitle: point.subtitle || meta.subtitle || point.description || '',
    accentColor: point.accentColor || meta.accentColor || '#f0c419',
    anchor: point.approach || point.position,
  }
}

function normalizeInteractables(source) {
  const list = Array.isArray(source) ? source : Object.values(source || {})
  return list
    .filter((item) => item && (Array.isArray(item.approach) || Array.isArray(item.position)))
    .map(enrichPoint)
}

/**
 * Proximity detector backed by Member 1's getNearbyInteraction when using
 * INTERACTION_POINTS, or evaluating custom interactables around `approach`/`position`.
 * Always emits canonical IDs (e.g. 'receptionist' -> 'receptionist-desk').
 */
export function findNearestInteractable(playerPos, interactables = INTERACTION_POINTS) {
  if (!playerPos) return null

  if (interactables === INTERACTION_POINTS) {
    const nearby = getNearbyInteraction(playerPos.x, playerPos.z)
    return enrichPoint(nearby)
  }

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
  const canonicalActiveId = activeTargetId ? resolveInteractionId(activeTargetId) : null

  useFrame(({ clock }) => {
    if (!playerPositionRef?.current) return

    if (disabled) {
      if (lastIdRef.current !== null) {
        lastIdRef.current = null
        if (onNearestChange) onNearestChange(null)
      }
      return
    }

    const nearest = findNearestInteractable(playerPositionRef.current, interactables)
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

  const activeItem = items.find((item) => item.id === canonicalActiveId)

  return (
    <group name="interaction-markers">
      {items.map((item) => {
        const isActive = item.id === canonicalActiveId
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
 * Click emits { id, room, label, position } with canonical ID via onInteract.
 */
export function InteractionPrompt({ target, onInteract, visible = true }) {
  if (!visible || !target) return null

  const canonicalId = resolveInteractionId(target.id)
  const meta = INTERACTION_REGISTRY[canonicalId] || {}
  const label = meta.label || target.label || canonicalId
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
