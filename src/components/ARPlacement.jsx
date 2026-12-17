/**
 * ARPlacement.jsx — in-Canvas logic for the WebXR (ARCore) tabletop experience.
 *
 * Must be rendered inside <XR store={…}> (from @react-three/xr v6).
 *
 * - Before a session: shows a slowly rotating miniature preview of the office.
 * - In an immersive-ar session:
 *     1. continuous hit test from the centre of the screen ('viewer' space) drives a reticle
 *        and a live preview of the office that follows the reticle (reposition before placing);
 *     2. a screen tap (XR 'select') or the PLACE OFFICE button places the office, creating a
 *        WebXR anchor when the device supports anchors (falls back to a fixed world pose);
 *     3. after placement, taps are ray-cast against hotspot boxes (rooms / Memory Wall /
 *        RE:JOIN Zone) to identify areas.
 *
 * Reuses the existing <Office/> component unchanged (one instance, shared geometries and
 * materials) with AR-friendly flags: no shadows, no outdoor ground, no reflection pre-pass.
 */
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useXR, useXRHitTest, useRequestXRAnchor, useXRStore } from '@react-three/xr'
import Office, { ROOMS, INTERACTION_IDS, INTERACTION_POINTS, WALL_HEIGHT } from '../scenes/Office'
import ARPlayer, { AR_INTERACTION_POINTS } from './ARPlayer'

// 'receptionist-desk' from Checkpoint 2 onward, 'receptionist' in older Office builds
const RECEPTION_ID = INTERACTION_IDS.RECEPTIONIST_DESK ?? INTERACTION_IDS.RECEPTIONIST

export const AR_DEFAULT_SCALE = 1.0 // 1:1 life-size (1 office metre = 1 AR world metre, 30 × 20 × 2.8 m)
export const AR_MINIATURE_SCALE = 0.08 // 1:13 tabletop miniature (2.4 × 1.6 m)
export const AR_PREVIEW_SCALE = 0.08 // intro screen rotating miniature preview
export const AR_MIN_SCALE = 0.04
export const AR_MAX_SCALE = 1.5

/**
 * Office-local coordinates aligned to the floor hit-test reticle when placing.
 * [0, 0, 2.5] is the open central Main Workspace aisle: at 1:1 scale, the 30 × 20 m
 * office surrounds the user while the player avatar spawns right in front of them.
 */
export const AR_ORIGIN_OFFSET = [0, 0, 2.5]

/* ------------------------------------------------------------------ */
/* Hotspots (office-local metres). Tier 0 = specific features, which  */
/* win over tier 1 = whole rooms when a tap ray hits both.            */
/* ------------------------------------------------------------------ */
const roomHotspot = (key, id, label, description, interactionId) => {
  const b = ROOMS[key].bounds
  return {
    id,
    tier: 1,
    label,
    description,
    interactionId,
    center: [(b.minX + b.maxX) / 2, WALL_HEIGHT / 2, (b.minZ + b.maxZ) / 2],
    size: [b.maxX - b.minX, WALL_HEIGHT, b.maxZ - b.minZ],
  }
}

const mw = AR_INTERACTION_POINTS['memory-wall'].position
const rz = AR_INTERACTION_POINTS['rejoin-zone'].position
const pm = AR_INTERACTION_POINTS['project-manager-desk'].position
const hr = AR_INTERACTION_POINTS['hr-desk'].position
const tech = AR_INTERACTION_POINTS['tech-desk'].position
const sam = AR_INTERACTION_POINTS['meeting-assistant-desk'].position

export const AR_HOTSPOTS = [
  {
    id: 'memory-wall',
    tier: 0,
    label: 'Memory Wall',
    interactionId: 'memory-wall',
    description: 'Meeting titles, timelines and outcomes on the north wall of the bullpen.',
    center: [mw[0], 1.45, mw[2] + 0.6],
    size: [4.6, 2.9, 1.6],
  },
  {
    id: 'rejoin-zone',
    tier: 0,
    label: 'RE:JOIN Zone',
    interactionId: 'rejoin-zone',
    description: 'Missed-meeting summaries, decisions and action items.',
    center: [rz[0] - 0.3, 1.1, rz[2]],
    size: [3.9, 2.4, 3.2],
  },
  {
    id: 'project-manager-desk',
    tier: 0,
    label: 'Maya — Project Manager',
    interactionId: 'project-manager-desk',
    description: 'Project Manager workstation inside the Manager Cabin.',
    center: [pm[0] - 0.5, 1.0, pm[2]],
    size: [2.4, 2.0, 2.4],
  },
  {
    id: 'hr-desk',
    tier: 0,
    label: 'Ryan — HR Assistant',
    interactionId: 'hr-desk',
    description: 'HR workstation on the north-west bullpen desk pod.',
    center: [hr[0], 1.0, hr[2] - 0.4],
    size: [2.0, 2.0, 2.0],
  },
  {
    id: 'tech-desk',
    tier: 0,
    label: 'Zara — Technical Assistant',
    interactionId: 'tech-desk',
    description: 'IT & Technical Support workstation on the north-east bullpen desk pod.',
    center: [tech[0], 1.0, tech[2] - 0.4],
    size: [2.0, 2.0, 2.0],
  },
  {
    id: 'meeting-assistant-desk',
    tier: 0,
    label: 'Sam — Meeting Assistant',
    interactionId: 'meeting-assistant-desk',
    description: 'Meeting Assistant workstation in the east-central bullpen pod.',
    center: [sam[0], 1.0, sam[2] - 0.4],
    size: [2.0, 2.0, 2.0],
  },
  roomHotspot('reception', 'reception', 'Alex — Receptionist', 'Front desk and waiting area. Alex greets visitors and routes them around the branch.', RECEPTION_ID),
  roomHotspot('conference', 'conference-room', 'Conference Room', 'Nine-seat meeting table with projector screen and whiteboard.', 'conference-room'),
  roomHotspot('workspace', 'workspace', 'Main Workspace', 'The bullpen: HR, Technical Support, Meeting Assistant, Sales & Accounting pods.', null),
  roomHotspot('manager', 'manager-cabin', 'Manager Cabin', "Maya's glass-walled project manager office.", null),
  roomHotspot('break', 'break-area', 'Break Room', 'Coffee machine, vending machines, fridge and lunch tables.', null),
].map((h) => ({
  ...h,
  box: new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(...h.center), new THREE.Vector3(...h.size)),
}))

/* ------------------------------------------------------------------ */
/* Helpers / scratch objects (no per-frame allocation)                 */
/* ------------------------------------------------------------------ */
const Y_AXIS = new THREE.Vector3(0, 1, 0)
const tmpMatrix = new THREE.Matrix4()
const tmpPos = new THREE.Vector3()
const tmpQuat = new THREE.Quaternion()
const tmpScale = new THREE.Vector3()
const rotQuat = new THREE.Quaternion()
const camPos = new THREE.Vector3()
const ray = new THREE.Ray()
const hitPoint = new THREE.Vector3()

const highlightMat = new THREE.MeshBasicMaterial({ color: '#ffd34d', transparent: true, opacity: 0.3, depthWrite: false })
const pinMat = new THREE.MeshBasicMaterial({ color: '#ffc61a' })
const reticleMat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide })
const reticleDotMat = new THREE.MeshBasicMaterial({ color: '#19c2b0' })

/** Pick the hotspot hit by a world-space ray (tier 0 wins over tier 1). */
export function pickHotspot(worldRay, officeObject) {
  const local = worldRay.clone().applyMatrix4(tmpMatrix.copy(officeObject.matrixWorld).invert())
  local.direction.normalize()
  for (const tier of [0, 1]) {
    let best = null
    let bestD = Infinity
    for (const h of AR_HOTSPOTS) {
      if (h.tier !== tier) continue
      if (local.intersectBox(h.box, hitPoint)) {
        const d = hitPoint.distanceTo(local.origin)
        if (d < bestD) {
          bestD = d
          best = h
        }
      }
    }
    if (best) return best
  }
  return null
}

/** Visual guide at the placement origin + 30x20m perimeter ticks while scanning before placement. */
function PlacementGuide({ visible }) {
  if (!visible) return null
  return (
    <group name="ar-placement-guide">
      {/* Placement origin ring + forward arrow (-Z into bullpen) at AR_ORIGIN_OFFSET */}
      <group position={[AR_ORIGIN_OFFSET[0], 0.025, AR_ORIGIN_OFFSET[2]]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} material={reticleDotMat}>
          <ringGeometry args={[0.35, 0.44, 36]} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, -0.65]} material={pinMat}>
          <coneGeometry args={[0.16, 0.36, 3]} />
        </mesh>
      </group>
      {/* Subtle 30m x 20m outer footprint border on the floor */}
      {[
        { pos: [0, 0.02, -10], size: [30, 0.02, 0.08] },
        { pos: [0, 0.02, 10], size: [30, 0.02, 0.08] },
        { pos: [-15, 0.02, 0], size: [0.08, 0.02, 20] },
        { pos: [15, 0.02, 0], size: [0.08, 0.02, 20] },
      ].map((edge, idx) => (
        <mesh key={idx} position={edge.pos} material={reticleDotMat}>
          <boxGeometry args={edge.size} />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Visual pieces                                                       */
/* ------------------------------------------------------------------ */
function Reticle({ reticleRef }) {
  return (
    <group ref={reticleRef} visible={false}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={reticleMat}>
        <ringGeometry args={[0.07, 0.09, 40]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} material={reticleDotMat}>
        <circleGeometry args={[0.018, 20]} />
      </mesh>
    </group>
  )
}

/** Floor highlight + floating pin above the selected hotspot (office-local units). */
function SelectionHighlight({ hotspot }) {
  const pinRef = useRef()
  useFrame(({ clock }) => {
    if (pinRef.current) pinRef.current.position.y = WALL_HEIGHT + 1.6 + Math.sin(clock.elapsedTime * 3) * 0.25
  })
  if (!hotspot) return null
  const [cx, , cz] = hotspot.center
  const [w, , d] = hotspot.size
  return (
    <group name="ar-selection">
      <mesh position={[cx, 0.06, cz]} material={highlightMat}>
        <boxGeometry args={[w, 0.06, d]} />
      </mesh>
      <group ref={pinRef} position={[cx, WALL_HEIGHT + 1.6, cz]}>
        <mesh rotation={[Math.PI, 0, 0]} position={[0, -0.35, 0]} material={pinMat}>
          <coneGeometry args={[0.55, 1.3, 16]} />
        </mesh>
        <mesh position={[0, 0.45, 0]} material={pinMat}>
          <sphereGeometry args={[0.6, 16, 12]} />
        </mesh>
      </group>
    </group>
  )
}

/** Continuous hit test from the centre of the screen. Only mounted during a session. */
function HitTester({ hitRef }) {
  useXRHitTest((results, getWorldMatrix) => {
    const hit = hitRef.current
    if (results.length > 0 && getWorldMatrix(tmpMatrix, results[0])) {
      hit.position.setFromMatrixPosition(tmpMatrix)
      hit.has = true
    } else {
      hit.has = false
    }
  }, 'viewer')
  return null
}

/* ------------------------------------------------------------------ */
/* Main AR scene                                                       */
/* ------------------------------------------------------------------ */
/**
 * Props:
 *   phase            'scanning' | 'placed'
 *   scale, rotation  user scale (0.02–0.2) and extra yaw in radians
 *   selectedId       id of the selected hotspot or null
 *   onHitChange(bool)        surface found / lost
 *   onPlaced({ anchored })   office placed
 *   onSelect(hotspot|null)   tap on the placed office
 *   apiRef           receives { place(), reset() } for the DOM overlay buttons
 *   joystickRef      { x, y } stick input from <ARJoystick/> (drives the player once placed)
 *   playerApiRef     receives { respawn() } from <ARPlayer/>
 *   onNearChange     nearest interaction point ({ id, label } | null) as the player walks
 */
export default function ARPlacement({
  phase, scale, rotation, selectedId, onHitChange, onPlaced, onSelect, apiRef,
  joystickRef, playerApiRef, onNearChange, onRoomChange,
}) {
  const session = useXR((s) => s.session)
  const store = useXRStore()
  const requestAnchor = useRequestXRAnchor()
  const camera = useThree((s) => s.camera)

  const officeRef = useRef()
  const officeBodyRef = useRef()
  const reticleRef = useRef()
  const hitRef = useRef({ has: false, position: new THREE.Vector3() })
  const lastHitReported = useRef(false)
  const baseYawRef = useRef(0)
  const placedRef = useRef(null) // { position, quaternion }
  const anchorRef = useRef(null)
  const previewAngle = useRef(0)
  const virtualOffsetRef = useRef({ x: 0, z: 0 })
  const anchorPoseRef = useRef({
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    scale: AR_DEFAULT_SCALE,
  })

  // latest props for event handlers / useFrame without re-subscribing
  const live = useRef({})
  live.current = { phase, scale, rotation, onHitChange, onPlaced, onSelect }

  const place = async () => {
    if (live.current.phase === 'placed' || !hitRef.current.has) return false
    const position = hitRef.current.position.clone()
    const quaternion = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, baseYawRef.current)
    placedRef.current = { position, quaternion }
    anchorRef.current = null
    virtualOffsetRef.current = { x: 0, z: 0 }
    live.current.onPlaced?.({ anchored: false })
    try {
      const anchor = await requestAnchor({ relativeTo: 'world', worldPosition: position, worldQuaternion: quaternion })
      if (anchor && placedRef.current?.position === position) {
        anchorRef.current = anchor
        live.current.onPlaced?.({ anchored: true })
      } else {
        anchor?.delete?.()
      }
    } catch {
      // anchors unsupported: the office stays at its fixed world pose (still tracked by ARCore)
    }
    return true
  }

  const reset = () => {
    anchorRef.current?.delete?.()
    anchorRef.current = null
    placedRef.current = null
    virtualOffsetRef.current = { x: 0, z: 0 }
  }

  useEffect(() => {
    if (apiRef) apiRef.current = { place, reset }
  })

  // forget placement when the session ends
  useEffect(() => {
    if (!session) {
      reset()
      playerApiRef?.current?.respawn()
      hitRef.current.has = false
      lastHitReported.current = false
    }
  }, [session])

  // screen taps arrive as WebXR 'select' events (taps on overlay buttons are filtered out by
  // the overlay's 'beforexrselect' handler)
  useEffect(() => {
    if (!session) return undefined
    const onSelectEvent = (event) => {
      if (live.current.phase !== 'placed') {
        place()
        return
      }
      const { originReferenceSpace, origin } = store.getState()
      const pose = originReferenceSpace && event.frame.getPose(event.inputSource.targetRaySpace, originReferenceSpace)
      if (!pose || !officeBodyRef.current) return
      tmpMatrix.fromArray(pose.transform.matrix)
      if (origin) tmpMatrix.premultiply(origin.matrixWorld)
      ray.origin.setFromMatrixPosition(tmpMatrix)
      ray.direction.set(0, 0, -1).transformDirection(tmpMatrix)
      officeBodyRef.current.updateMatrixWorld(true)
      live.current.onSelect?.(pickHotspot(ray, officeBodyRef.current))
    }
    session.addEventListener('select', onSelectEvent)
    return () => session.removeEventListener('select', onSelectEvent)
  }, [session, store])

  useFrame((state, delta, frame) => {
    const office = officeRef.current
    const reticle = reticleRef.current
    if (!office || !reticle) return
    const { phase: currentPhase, scale: s, rotation: r } = live.current

    // desktop / pre-session preview: frame the 2.4 m miniature for any screen shape
    if (!session) {
      const aspect = state.size.width / Math.max(1, state.size.height)
      const halfH = THREE.MathUtils.degToRad(state.camera.fov / 2)
      const halfW = Math.atan(Math.tan(halfH) * aspect)
      const dist = Math.max(3.2, 1.45 / Math.tan(halfW))
      state.camera.position.set(0, dist * 0.62, dist * 0.78)
      state.camera.lookAt(0, aspect < 1 ? -dist * 0.42 : 0, 0) // portrait: keep the model above the intro card
      reticle.visible = false
      previewAngle.current += delta * 0.25
      office.visible = true
      office.position.set(0, 0, 0)
      office.quaternion.setFromAxisAngle(Y_AXIS, previewAngle.current)
      office.scale.setScalar(AR_PREVIEW_SCALE)
      return
    }

    const hit = hitRef.current
    if (hit.has !== lastHitReported.current) {
      lastHitReported.current = hit.has
      live.current.onHitChange?.(hit.has)
    }

    if (currentPhase !== 'placed' || !placedRef.current) {
      // follow the reticle so the user can reposition before placing
      reticle.visible = hit.has
      office.visible = hit.has
      if (!hit.has) return
      reticle.position.copy(hit.position)
      camera.getWorldPosition(camPos)
      baseYawRef.current = Math.atan2(camPos.x - hit.position.x, camPos.z - hit.position.z) // entrance faces the user
      office.position.copy(hit.position)
      office.quaternion.setFromAxisAngle(Y_AXIS, baseYawRef.current + r)
      office.scale.setScalar(s)
      return
    }

    // placed: follow the anchor when available, else the stored world pose
    reticle.visible = false
    let position = placedRef.current.position
    let quaternion = placedRef.current.quaternion
    const anchor = anchorRef.current
    const { originReferenceSpace, origin } = store.getState()
    if (anchor && frame && originReferenceSpace) {
      const pose = frame.getPose(anchor.anchorSpace, originReferenceSpace)
      if (pose) {
        tmpMatrix.fromArray(pose.transform.matrix)
        if (origin) tmpMatrix.premultiply(origin.matrixWorld)
        tmpMatrix.decompose(tmpPos, tmpQuat, tmpScale)
        position = tmpPos
        quaternion = tmpQuat
      }
    }
    office.visible = true
    office.position.copy(position)
    office.quaternion.copy(quaternion).multiply(rotQuat.setFromAxisAngle(Y_AXIS, r))
    office.scale.setScalar(s)

    // Keep anchorPoseRef synced with the exact placed anchor world pose before ARPlayer runs
    anchorPoseRef.current.position.copy(office.position)
    anchorPoseRef.current.quaternion.copy(office.quaternion)
    anchorPoseRef.current.scale = s
  })

  const selected = AR_HOTSPOTS.find((h) => h.id === selectedId) || null

  return (
    <>
      {!session && <color attach="background" args={['#0b1326']} />}
      <hemisphereLight args={['#ffffff', '#8d8578', 1.25]} />
      <directionalLight position={[2, 6, 3]} intensity={1.7} />
      {session && <HitTester hitRef={hitRef} />}
      <Reticle reticleRef={reticleRef} />
      <group ref={officeRef} name="ar-office" visible={false}>
        <group
          ref={officeBodyRef}
          position={session ? [-AR_ORIGIN_OFFSET[0], -AR_ORIGIN_OFFSET[1], -AR_ORIGIN_OFFSET[2]] : [0, 0, 0]}
        >
          <Office
            withLighting={false}
            shadows={false}
            reflections={false}
            showGround={false}
            showCeilingLights={false}
            cutaway={!session || scale < 0.5}
          />
          <ARPlayer
            enabled={Boolean(session) && phase === 'placed'}
            inputRef={joystickRef}
            anchorPoseRef={anchorPoseRef}
            originOffset={AR_ORIGIN_OFFSET}
            virtualOffsetRef={virtualOffsetRef}
            officeBodyRef={officeBodyRef}
            apiRef={playerApiRef}
            onNearChange={onNearChange}
            onRoomChange={onRoomChange}
          />
          <PlacementGuide visible={Boolean(session) && phase !== 'placed'} />
          <SelectionHighlight hotspot={session && phase === 'placed' ? selected : null} />
        </group>
      </group>
    </>
  )
}
