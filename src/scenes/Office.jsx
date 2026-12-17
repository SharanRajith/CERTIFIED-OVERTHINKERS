/**
 * Office.jsx — RE:JOIN AI · The Dunder Mifflinverse — complete 3D office (Member 1).
 *
 * USAGE (Member 4 — inside an existing @react-three/fiber <Canvas shadows>):
 *
 *   import Office from './scenes/Office'
 *   <Canvas shadows camera={{ position: [22, 24, 26], fov: 40 }}>
 *     <Office />
 *   </Canvas>
 *
 * PROPS (all optional):
 *   position           [x,y,z]  default [0,0,0]. Exported coordinates assume the origin;
 *                               if you move the office, offset them by the same amount.
 *   cutaway            boolean  default true. Lowers the south facade to 1 m so an isometric /
 *                               third-person camera from the south can see inside.
 *   showCeilingLights  boolean  default true (panels face down: invisible from overhead cameras).
 *   withLighting       boolean  default true. Set false if the app provides its own lights.
 *   shadows            boolean  default true. One shadow-casting directional light.
 *   showInteractionMarkers boolean default false. Shows yellow debug rings at interaction anchors.
 *   reflections        boolean  default true. Environment reflections on glass / metal / screens.
 *   showGround         boolean  default true. Outdoor ground, sidewalk and bushes (set false for AR).
 *   children                    rendered inside the office group (e.g. player, NPCs).
 *
 * INTEGRATION DATA (named exports, WORLD coordinates in metres, y up, floor at y = 0):
 *   INTERACTION_IDS       Checkpoint 2: RECEPTIONIST_DESK, PROJECT_MANAGER_DESK, HR_DESK, TECH_DESK,
 *                         MEETING_ASSISTANT_DESK, CONFERENCE_ROOM, REJOIN_ZONE · additional: MEMORY_WALL
 *                         · deprecated alias: RECEPTIONIST (= 'receptionist-desk')
 *   CHECKPOINT2_INTERACTION_IDS  the seven Checkpoint 2 IDs
 *   LEGACY_INTERACTION_ALIASES / resolveInteractionId(id)   'receptionist' → 'receptionist-desk'
 *   INTERACTION_POINTS    { [id]: { id, label, room, position:[x,y,z], approach:[x,y,z], radius,
 *                           description, legacyIds } }  (8 points: the seven IDs + memory-wall)
 *                         position = where the NPC / feature is; approach = where the player stands
 *                         (outside all colliders); radius = trigger distance from approach.
 *   ROOMS                 { reception, workspace, conference, manager, break } → { id, label, bounds, center, size }
 *   WALL_COLLIDERS        [{ id, type:'wall', min:[x,z], max:[x,z] }]
 *   FURNITURE_COLLIDERS   [{ id, type:'furniture', room, min:[x,z], max:[x,z] }]
 *   COLLIDERS             walls + furniture
 *   OPENINGS              door / passage gaps
 *   OFFICE_BOUNDS, WALL_HEIGHT, SPAWN_POINT, SPAWN_YAW
 *   getRoomAt(x, z)               → room object or null
 *   getInteractionPoint(id)       → INTERACTION_POINTS[id] (legacy IDs accepted)
 *   getNearbyInteraction(x, z)    → closest interaction whose radius contains (x,z), or null
 *   collides(x, z, radius = 0.3)  → true if a circle at (x,z) overlaps any collider
 *
 * Scene graph: every interaction anchor is an empty <group name="<id>"> with
 *   userData = { interactionId, type: 'interaction', radius }  →  scene.getObjectByName('memory-wall')
 */
import OfficeEnvironment, {
  OfficeLighting, ROOMS, WALL_COLLIDERS, OPENINGS, OFFICE_BOUNDS, WALL_HEIGHT,
} from '../components/Environment'
import {
  Reception, Workspace, ConferenceRoom, ManagerCabin, BreakArea,
  ROOM_FURNITURE_COLLIDERS, INTERACTION_ANCHORS,
} from '../components/Rooms'
import { Cyl, MAT } from '../components/Furniture'

export { ROOMS, WALL_COLLIDERS, OPENINGS, OFFICE_BOUNDS, WALL_HEIGHT }

export const INTERACTION_IDS = Object.freeze({
  // Checkpoint 2 (required)
  RECEPTIONIST_DESK: 'receptionist-desk',
  PROJECT_MANAGER_DESK: 'project-manager-desk',
  HR_DESK: 'hr-desk',
  TECH_DESK: 'tech-desk',
  MEETING_ASSISTANT_DESK: 'meeting-assistant-desk',
  CONFERENCE_ROOM: 'conference-room',
  REJOIN_ZONE: 'rejoin-zone',
  // additional
  MEMORY_WALL: 'memory-wall',
  /** @deprecated Checkpoint 1 key, kept so existing `INTERACTION_IDS.RECEPTIONIST` lookups keep working. */
  RECEPTIONIST: 'receptionist-desk',
})

/** The Checkpoint 2 interaction IDs, in display order. */
export const CHECKPOINT2_INTERACTION_IDS = Object.freeze([
  'receptionist-desk',
  'project-manager-desk',
  'hr-desk',
  'tech-desk',
  'meeting-assistant-desk',
  'conference-room',
  'rejoin-zone',
])

/** Old ID → current ID. getInteractionPoint() accepts either. */
export const LEGACY_INTERACTION_ALIASES = Object.freeze({ receptionist: 'receptionist-desk' })

/** Maps a legacy ID (e.g. 'receptionist') to its current ID; other IDs pass through unchanged. */
export function resolveInteractionId(id) {
  return LEGACY_INTERACTION_ALIASES[id] || id
}

const toWorld = (roomKey, [x, y, z]) => {
  const [cx, , cz] = ROOMS[roomKey].center
  return [cx + x, y, cz + z]
}

export const INTERACTION_POINTS = Object.freeze(
  Object.fromEntries(
    Object.entries(INTERACTION_ANCHORS).map(([id, a]) => [
      id,
      {
        id,
        label: a.label,
        room: ROOMS[a.room].id,
        position: toWorld(a.room, a.local),
        approach: toWorld(a.room, a.approach),
        radius: a.radius,
        description: a.description,
        legacyIds: a.legacyIds || [],
      },
    ]),
  ),
)

export const FURNITURE_COLLIDERS = Object.entries(ROOM_FURNITURE_COLLIDERS).flatMap(([roomKey, list]) => {
  const [cx, , cz] = ROOMS[roomKey].center
  return list.map(({ id, center, size }) => ({
    id: `furniture:${id}`,
    type: 'furniture',
    room: ROOMS[roomKey].id,
    min: [cx + center[0] - size[0] / 2, cz + center[1] - size[1] / 2],
    max: [cx + center[0] + size[0] / 2, cz + center[1] + size[1] / 2],
  }))
})

export const COLLIDERS = [...WALL_COLLIDERS, ...FURNITURE_COLLIDERS]

/** Player start: just inside the main entrance, facing north (-Z) into reception. */
export const SPAWN_POINT = [-10.5, 0, 8.4]
export const SPAWN_YAW = Math.PI // rotation.y so that a model facing +Z looks toward -Z

export function getRoomAt(x, z) {
  return (
    Object.values(ROOMS).find(
      ({ bounds: b }) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ,
    ) || null
  )
}

/** Accepts current IDs and legacy aliases (getInteractionPoint('receptionist') → receptionist-desk). */
export function getInteractionPoint(id) {
  return INTERACTION_POINTS[resolveInteractionId(id)] || null
}

export function getNearbyInteraction(x, z) {
  let best = null
  let bestD = Infinity
  for (const p of Object.values(INTERACTION_POINTS)) {
    const [px, , pz] = p.approach
    const d = Math.hypot(x - px, z - pz)
    if (d <= p.radius && d < bestD) {
      best = p
      bestD = d
    }
  }
  return best
}

export function collides(x, z, radius = 0.3) {
  for (const { min, max } of COLLIDERS) {
    const nx = Math.max(min[0], Math.min(x, max[0]))
    const nz = Math.max(min[1], Math.min(z, max[1]))
    if ((x - nx) ** 2 + (z - nz) ** 2 < radius * radius) return true
  }
  return false
}

function InteractionAnchors({ showMarkers }) {
  return (
    <group name="interaction-anchors">
      {Object.values(INTERACTION_POINTS).map((p) => (
        <group
          key={p.id}
          name={p.id}
          position={p.position}
          userData={{ interactionId: p.id, type: 'interaction', radius: p.radius, room: p.room, label: p.label, legacyIds: p.legacyIds }}
        >
          {showMarkers && (
            <Cyl position={[0, 0.03 - p.position[1], 0]} size={[0.5, 0.02, 0.5]} material={MAT.marker} shadow={false} />
          )}
        </group>
      ))}
    </group>
  )
}

export default function Office({
  position = [0, 0, 0],
  cutaway = true,
  showCeilingLights = true,
  withLighting = true,
  shadows = true,
  showInteractionMarkers = false,
  reflections = true,
  showGround = true,
  children,
}) {
  return (
    <group name="dunder-mifflin-office" position={position}>
      {withLighting && <OfficeLighting shadows={shadows} />}
      <OfficeEnvironment cutaway={cutaway} showCeilingLights={showCeilingLights} reflections={reflections} showGround={showGround} />

      <Reception position={ROOMS.reception.center} />
      <Workspace position={ROOMS.workspace.center} />
      <ConferenceRoom position={ROOMS.conference.center} />
      <ManagerCabin position={ROOMS.manager.center} />
      <BreakArea position={ROOMS.break.center} />

      <InteractionAnchors showMarkers={showInteractionMarkers} />
      {children}
    </group>
  )
}
