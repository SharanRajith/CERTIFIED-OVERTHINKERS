/**
 * Environment.jsx — structural shell of the office (Member 1: 3D Environment).
 * Floors, walls, doors, windows, ceiling lights and scene lighting + the layout constants
 * that the rest of the team can rely on (room bounds, wall colliders, door openings).
 *
 * COORDINATE SYSTEM (world, metres, Office mounted at the origin):
 *   X: west (-15) → east (+15)      Z: north (-10) → south (+10)      Y: up, floor at y = 0
 *   Main entrance is on the SOUTH wall (z = +10) in the reception area.
 *
 *          x=-15          x=-6                  x=7              x=15
 *   z=-10  +--------------+---------------------+----------------+
 *          | CONFERENCE   |                     | MANAGER CABIN  |
 *          |   ROOM      door   MAIN WORKSPACE  door (glass wall) |
 *   z=0    +--------------+   (memory wall on   +----------------+
 *          | RECEPTION    :    north wall)      :  BREAK AREA    |
 *          |              :  (open)     (open)  :                |
 *   z=10   +-----[ENTRANCE]---------------------+----------------+
 */
import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { Box, WorldBox, MAT, GEO } from './Furniture'

/* ------------------------------------------------------------------ */
/* Layout constants (exported for collision / navigation / AI teams)   */
/* ------------------------------------------------------------------ */
export const WALL_HEIGHT = 2.8
export const WALL_THICKNESS = 0.15
export const OFFICE_BOUNDS = { minX: -15, maxX: 15, minZ: -10, maxZ: 10 }

const room = (id, label, minX, maxX, minZ, maxZ, floor) => ({
  id,
  label,
  bounds: { minX, maxX, minZ, maxZ },
  center: [(minX + maxX) / 2, 0, (minZ + maxZ) / 2],
  size: [maxX - minX, maxZ - minZ],
  floor,
})

/** Room footprints in world coordinates. Rooms tile the office exactly with no overlap. */
export const ROOMS = {
  reception: room('reception', 'Reception', -15, -6, 0, 10, 'tile'),
  workspace: room('workspace', 'Main Workspace', -6, 7, -10, 10, 'carpet'),
  conference: room('conference-room', 'Conference Room', -15, -6, -10, 0, 'carpetConference'),
  manager: room('manager-cabin', 'Manager Cabin', 7, 15, -10, 0, 'carpetManager'),
  break: room('break-area', 'Break Area', 7, 15, 0, 10, 'tileBreak'),
}

/**
 * Wall centre-lines (axis-aligned). Gaps between segments are door openings.
 * type: 'solid' (default) | 'glass' (half wall + glass + blinds). front: south facade (cut away for the camera).
 */
export const WALL_SEGMENTS = [
  // exterior
  { id: 'ext-north', from: [-15, -10], to: [15, -10], exterior: true },
  { id: 'ext-west', from: [-15, -10], to: [-15, 10], exterior: true },
  { id: 'ext-east', from: [15, -10], to: [15, 10], exterior: true },
  { id: 'ext-south-west', from: [-15, 10], to: [-11.25, 10], exterior: true, front: true },
  { id: 'ext-south-east', from: [-9.75, 10], to: [15, 10], exterior: true, front: true },
  // conference room
  { id: 'conference-south', from: [-15, 0], to: [-6, 0] },
  { id: 'conference-east-north', from: [-6, -10], to: [-6, -3.1] },
  { id: 'conference-east-south', from: [-6, -1.9], to: [-6, 0] },
  // reception ↔ workspace (wide opening z 2..8)
  { id: 'reception-east-north', from: [-6, 0], to: [-6, 2] },
  { id: 'reception-east-south', from: [-6, 8], to: [-6, 10] },
  // manager cabin
  { id: 'manager-west-north', from: [7, -10], to: [7, -6] },
  { id: 'manager-west-glass', from: [7, -6], to: [7, -2.3], type: 'glass' },
  { id: 'manager-west-south', from: [7, -1.1], to: [7, 0] },
  { id: 'manager-south', from: [7, 0], to: [15, 0] },
  // break area ↔ workspace (wide opening z 2.5..7.5)
  { id: 'break-west-north', from: [7, 0], to: [7, 2.5] },
  { id: 'break-west-south', from: [7, 7.5], to: [7, 10] },
]

/** Door / passage openings (walkable gaps in the walls). axis = direction the wall runs. */
export const OPENINGS = [
  { id: 'entrance', center: [-10.5, 10], axis: 'x', width: 1.5, door: 'glass-double', connects: ['outside', 'reception'] },
  { id: 'conference-door', center: [-6, -2.5], axis: 'z', width: 1.2, door: 'single', connects: ['conference-room', 'workspace'] },
  { id: 'manager-door', center: [7, -1.7], axis: 'z', width: 1.2, door: 'single', connects: ['manager-cabin', 'workspace'] },
  { id: 'reception-passage', center: [-6, 5], axis: 'z', width: 6, door: null, connects: ['reception', 'workspace'] },
  { id: 'break-passage', center: [7, 5], axis: 'z', width: 5, door: null, connects: ['break-area', 'workspace'] },
]

/** Axis-aligned wall boxes on the XZ plane: { id, type, min:[x,z], max:[x,z] }. */
export const WALL_COLLIDERS = WALL_SEGMENTS.map((s) => {
  const t = WALL_THICKNESS / 2
  return {
    id: `wall:${s.id}`,
    type: 'wall',
    min: [Math.min(s.from[0], s.to[0]) - t, Math.min(s.from[1], s.to[1]) - t],
    max: [Math.max(s.from[0], s.to[0]) + t, Math.max(s.from[1], s.to[1]) + t],
  }
})

/** Exterior windows: centre on the wall line, axis = direction of the wall. */
const WINDOWS = [
  { c: [-12.5, -10], axis: 'x' }, { c: [-8.5, -10], axis: 'x' },
  { c: [-4, -10], axis: 'x' }, { c: [5, -10], axis: 'x' },
  { c: [9.5, -10], axis: 'x' }, { c: [12.5, -10], axis: 'x' },
  { c: [-15, -8.3], axis: 'z' }, { c: [-15, -1.7], axis: 'z' },
  { c: [-15, 3], axis: 'z' }, { c: [-15, 7], axis: 'z' },
  { c: [15, -6], axis: 'z' }, { c: [15, -2], axis: 'z' },
]

/* ------------------------------------------------------------------ */
/* Floors                                                              */
/* ------------------------------------------------------------------ */
export function Floors({ showGround = true }) {
  return (
    <group name="floors">
      {/* outside ground + sidewalk + entrance mat (hidden for AR tabletop placement) */}
      {showGround && (
        <>
          <WorldBox position={[0, -0.06, 0]} size={[90, 0.05, 70]} tile={6} material={MAT.ground} shadow={false} />
          <WorldBox position={[-10.5, -0.03, 11.6]} size={[6, 0.04, 3]} tile={2} material={MAT.concrete} shadow={false} />
          <Box position={[-10.5, 0.004, 10.7]} size={[1.8, 0.01, 0.9]} material={MAT.mat} shadow={false} />
        </>
      )}
      {Object.values(ROOMS).map((r) => (
        <WorldBox
          key={r.id}
          name={`floor:${r.id}`}
          userData={{ roomId: r.id }}
          position={[r.center[0], -0.025, r.center[2]]}
          size={[r.size[0], 0.05, r.size[1]]}
          tile={r.floor.startsWith('tile') ? 1.2 : 1}
          material={MAT[r.floor]}
          shadow={false}
        />
      ))}
      {/* welcome mat inside the entrance */}
      <Box position={[-10.5, 0.004, 9.2]} size={[2, 0.01, 1.1]} material={MAT.mat} shadow={false} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Walls                                                               */
/* ------------------------------------------------------------------ */
function segmentTransform(s) {
  const [x1, z1] = s.from
  const [x2, z2] = s.to
  const alongX = z1 === z2
  const length = alongX ? Math.abs(x2 - x1) : Math.abs(z2 - z1)
  return { alongX, length, cx: (x1 + x2) / 2, cz: (z1 + z2) / 2 }
}

function GlassWall({ s, height }) {
  const { alongX, length, cx, cz } = segmentTransform(s)
  const T = WALL_THICKNESS
  const sz = (l, h, t = T) => (alongX ? [l, h, t] : [t, h, l])
  const along = (d) => (alongX ? [cx + d, 0, cz] : [cx, 0, cz + d])
  const mullions = Math.max(1, Math.round(length / 1.25))
  const at = (d, y) => {
    const p = along(d)
    return [p[0], y, p[2]]
  }
  return (
    <group name={`wall:${s.id}`}>
      <Box position={at(0, 0.45)} size={sz(length, 0.9)} material={MAT.wallInterior} />
      <Box position={at(0, (2.2 + height) / 2)} size={sz(length, height - 2.2)} material={MAT.wallInterior} />
      <Box position={at(0, 1.55)} size={sz(length, 1.3, 0.04)} material={MAT.glass} shadow={false} />
      {Array.from({ length: mullions + 1 }, (_, i) => (
        <Box key={i} position={at(-length / 2 + (i * length) / mullions, 1.55, 0)} size={sz(0.06, 1.3, 0.08)} material={MAT.darkMetal} />
      ))}
      {/* half-drawn blinds */}
      {Array.from({ length: 7 }, (_, i) => (
        <Box key={`b${i}`} position={at(0, 2.16 - i * 0.075, 0)} size={sz(length - 0.1, 0.05, 0.03)} material={MAT.white} shadow={false} />
      ))}
    </group>
  )
}

export function Walls({ cutaway = true }) {
  return (
    <group name="walls">
      {WALL_SEGMENTS.map((s, i) => {
        // interior walls are a hair lower than the exterior ones to avoid z-fighting where walls meet
        const height = s.front && cutaway ? 1.0 : s.exterior ? WALL_HEIGHT : WALL_HEIGHT - 0.01 * (1 + (i % 3))
        if (s.type === 'glass') return <GlassWall key={s.id} s={s} height={height} />
        const { alongX, length, cx, cz } = segmentTransform(s)
        // exterior side walls are shortened so the corners do not overlap the north/south walls
        const l = s.exterior && !alongX ? length - WALL_THICKNESS : length
        return (
          <WorldBox
            key={s.id}
            name={`wall:${s.id}`}
            userData={{ collider: true, type: 'wall' }}
            position={[cx, height / 2, cz]}
            size={alongX ? [l + (s.exterior ? WALL_THICKNESS : 0), height, WALL_THICKNESS] : [WALL_THICKNESS, height, l]}
            tile={2}
            material={s.exterior ? MAT.wall : MAT.wallInterior}
          />
        )
      })}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Windows                                                             */
/* ------------------------------------------------------------------ */
export function Window({ width = 1.8, height = 1.3, sill = 1.0, ...props }) {
  const T = WALL_THICKNESS + 0.04
  const y = sill + height / 2
  return (
    <group {...props}>
      <Box position={[0, y, 0]} size={[width, height, T - 0.01]} material={MAT.sky} shadow={false} />
      <Box position={[0, sill + height + 0.03, 0]} size={[width + 0.12, 0.06, T]} material={MAT.white} />
      <Box position={[0, sill - 0.03, 0]} size={[width + 0.12, 0.06, T + 0.08]} material={MAT.white} />
      <Box position={[-width / 2 - 0.03, y, 0]} size={[0.06, height, T]} material={MAT.white} />
      <Box position={[width / 2 + 0.03, y, 0]} size={[0.06, height, T]} material={MAT.white} />
      <Box position={[0, y, 0]} size={[0.05, height, T + 0.005]} material={MAT.white} />
    </group>
  )
}

export function Windows() {
  return (
    <group name="windows">
      {WINDOWS.map(({ c, axis }, i) => (
        <Window key={i} position={[c[0], 0, c[1]]} rotation={[0, axis === 'x' ? 0 : Math.PI / 2, 0]} />
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Doors                                                               */
/* ------------------------------------------------------------------ */
/** Door leaf hinged at the group origin, extending along local +X. */
export function DoorLeaf({ width = 1.1, height = 2.1, glass = false, ...props }) {
  return (
    <group {...props}>
      {glass ? (
        <>
          <Box position={[width / 2, height / 2, 0]} size={[width, height, 0.03]} material={MAT.glass} shadow={false} />
          <Box position={[width / 2, height - 0.03, 0]} size={[width, 0.06, 0.05]} material={MAT.darkMetal} />
          <Box position={[width / 2, 0.03, 0]} size={[width, 0.06, 0.05]} material={MAT.darkMetal} />
          <Box position={[0.03, height / 2, 0]} size={[0.06, height, 0.05]} material={MAT.darkMetal} />
          <Box position={[width - 0.03, height / 2, 0]} size={[0.06, height, 0.05]} material={MAT.darkMetal} />
          <Box position={[width - 0.15, 1.0, 0.04]} size={[0.03, 0.5, 0.03]} material={MAT.metal} />
        </>
      ) : (
        <>
          <Box position={[width / 2, height / 2, 0]} size={[width, height, 0.045]} material={MAT.door} />
          <Box position={[width - 0.1, 1.0, 0.04]} size={[0.1, 0.03, 0.04]} material={MAT.metal} />
          <Box position={[width - 0.1, 1.0, -0.04]} size={[0.1, 0.03, 0.04]} material={MAT.metal} />
        </>
      )}
    </group>
  )
}

export function Doors({ cutaway = true }) {
  const H = WALL_HEIGHT - 0.04
  return (
    <group name="doors">
      {/* main entrance: glass double doors, swung outward */}
      <group name="door:entrance">
        <DoorLeaf glass width={0.74} position={[-11.25, 0, 10]} rotation={[0, -1.2, 0]} />
        <DoorLeaf glass width={0.74} position={[-9.75, 0, 10]} rotation={[0, Math.PI + 1.2, 0]} />
        {!cutaway && <Box position={[-10.5, (2.2 + WALL_HEIGHT) / 2, 10]} size={[1.5, WALL_HEIGHT - 2.2, WALL_THICKNESS]} material={MAT.wall} />}
        <Box position={[-11.25, 1.1, 10]} size={[0.08, 2.2, 0.2]} material={MAT.darkMetal} />
        <Box position={[-9.75, 1.1, 10]} size={[0.08, 2.2, 0.2]} material={MAT.darkMetal} />
        <Box position={[-10.5, 2.22, 10]} size={[1.58, 0.08, 0.2]} material={MAT.darkMetal} />
      </group>
      {/* conference room door (wall x = -6), open into the workspace */}
      <group name="door:conference">
        <Box position={[-6, (2.15 + H) / 2, -2.5]} size={[WALL_THICKNESS, H - 2.15, 1.2]} material={MAT.wallInterior} />
        <DoorLeaf width={1.1} position={[-6, 0, -3.05]} rotation={[0, -0.35, 0]} />
      </group>
      {/* manager cabin door (wall x = 7), open into the workspace */}
      <group name="door:manager">
        <Box position={[7, (2.15 + H) / 2, -1.7]} size={[WALL_THICKNESS, H - 2.15, 1.2]} material={MAT.wallInterior} />
        <DoorLeaf width={1.1} position={[7, 0, -2.25]} rotation={[0, -Math.PI + 0.35, 0]} />
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Ceiling lights (face down: visible from inside, invisible from an   */
/* overhead/isometric camera thanks to back-face culling)              */
/* ------------------------------------------------------------------ */
export function CeilingLights() {
  const panels = []
  Object.values(ROOMS).forEach((r) => {
    const nx = Math.max(1, Math.floor(r.size[0] / 3.4))
    const nz = Math.max(1, Math.floor(r.size[1] / 3.4))
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++)
        panels.push([
          r.bounds.minX + ((i + 0.5) * r.size[0]) / nx,
          r.bounds.minZ + ((j + 0.5) * r.size[1]) / nz,
        ])
  })
  return (
    <group name="ceiling-lights">
      {panels.map(([x, z], i) => (
        <mesh
          key={i}
          geometry={GEO.plane}
          material={MAT.ceilingLight}
          position={[x, WALL_HEIGHT - 0.05, z]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[0.6, 1.2, 1]}
        />
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Lighting (1 shadow-casting light only)                              */
/* ------------------------------------------------------------------ */
export function OfficeLighting({ shadows = true }) {
  return (
    <group name="office-lighting">
      <hemisphereLight args={['#fff8ec', '#6d6458', 1.1]} />
      <ambientLight intensity={0.35} />
      <directionalLight
        position={[12, 24, 14]}
        intensity={1.9}
        castShadow={shadows}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-20}
        shadow-camera-right={20}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-camera-near={1}
        shadow-camera-far={70}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-14, 12, -10]} intensity={0.45} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Reflections: one small pre-filtered environment map (RoomEnvironment */
/* via PMREM) applied ONLY to glossy materials — glass, window panes,   */
/* metal, screens, counter tops. Matte surfaces are unaffected.         */
/* ------------------------------------------------------------------ */
const REFLECTIVE = [
  ['glass', 1.6], ['sky', 0.6], ['metal', 0.45], ['darkMetal', 0.4], ['cabinet', 0.2], ['fridge', 0.4],
  ['counterTop', 0.6], ['screen', 0.5], ['screenOff', 0.8], ['leather', 0.35], ['waterBlue', 0.8],
]

export function ReflectionEnvironment() {
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const envMap = pmrem.fromScene(room, 0.04).texture
    REFLECTIVE.forEach(([key, intensity]) => {
      MAT[key].envMap = envMap
      MAT[key].envMapIntensity = intensity
      MAT[key].needsUpdate = true
    })
    room.traverse((o) => o.geometry && o.geometry.dispose())
    pmrem.dispose()
    return () => {
      REFLECTIVE.forEach(([key]) => {
        MAT[key].envMap = null
        MAT[key].needsUpdate = true
      })
      envMap.dispose()
    }
  }, [gl])
  return null
}

/** Complete shell: floors + walls + windows + doors + ceiling lights. */
export default function OfficeEnvironment({ cutaway = true, showCeilingLights = true, reflections = true, showGround = true }) {
  return (
    <group name="office-environment">
      {reflections && <ReflectionEnvironment />}
      <Floors showGround={showGround} />
      <Walls cutaway={cutaway} />
      <Windows />
      <Doors cutaway={cutaway} />
      {showCeilingLights && <CeilingLights />}
      {/* exterior bushes along the front facade */}
      {showGround && [-13.5, -7.5, -3, 3, 9, 13].map((x) => (
        <mesh key={x} geometry={GEO.sphere} material={MAT.foliage} position={[x, 0.35, 10.7]} scale={[1.1, 0.7, 0.7]} castShadow />
      ))}
    </group>
  )
}
