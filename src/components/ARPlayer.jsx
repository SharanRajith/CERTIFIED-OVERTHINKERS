/**
 * ARPlayer.jsx — First-Person Perspective (FPP) AR locomotion, eye-height, collision & prompts.
 *
 * In AR mode the device's WebXR camera IS the user's eyes: no third-person avatar mesh or
 * floating beacon is rendered.
 *   - Phone orientation (WebXR pose) controls first-person viewing direction.
 *   - Bottom-left virtual joystick moves the player forward/backward/left/right relative to
 *     the camera's facing direction across the 30 × 20 m office (no real-room walking needed).
 *   - At 1:1 scale, virtual floor height adjusts relative to camera Y so eye level stays at
 *     realistic human height (1.55 m) whether standing or seated.
 *   - Member 2's `resolveCircleAABBCollision` enforces wall and furniture collision.
 *   - Proximity detection covers all 8 Checkpoint 2 stations (Alex, Maya, Ryan, Zara, Sam,
 *     Conference Room, RE:JOIN Zone, Memory Wall).
 */
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { resolveCircleAABBCollision } from './Player'
import { findNearestInteractable } from './Interaction'
import { COLLIDERS, OFFICE_BOUNDS, INTERACTION_POINTS, getRoomAt } from '../scenes/Office'

export const AR_WALK_SPEED = 3.2 // office metres / second
export const AR_SPRINT_MULTIPLIER = 1.55
export const HUMAN_EYE_HEIGHT = 1.55 // metres above virtual floor at 1:1 scale
const PLAYER_RADIUS = 0.3
const DEAD_ZONE = 0.16
const SPRINT_AT = 0.85

/** All 8 Checkpoint 2 stations for AR proximity prompts (uses Office exports when present). */
export const AR_INTERACTION_POINTS = (() => {
  const base = { ...INTERACTION_POINTS }
  // Normalize legacy 'receptionist' key if running on Checkpoint 1 Office.jsx
  const legacyRec = base.receptionist
  if (!base['receptionist-desk'] && legacyRec) {
    delete base.receptionist
    base['receptionist-desk'] = { ...legacyRec, id: 'receptionist-desk' }
  }
  const defs = {
    'receptionist-desk': {
      id: 'receptionist-desk',
      label: 'Alex — Receptionist',
      subtitle: 'Front desk greeting, visitor check-in & branch routing',
      room: 'reception',
      position: [-9.9, 0, 2.9],
      approach: [-9.9, 0, 5.3],
      radius: 2.2,
    },
    'project-manager-desk': {
      id: 'project-manager-desk',
      label: 'Maya — Project Manager',
      subtitle: 'Project status, sprint alignment & manager cabin',
      room: 'manager-cabin',
      position: [12.3, 0, -4.8],
      approach: [10.1, 0, -4.8],
      radius: 2.0,
    },
    'hr-desk': {
      id: 'hr-desk',
      label: 'Ryan — HR Assistant',
      subtitle: 'People ops, onboarding & team policies',
      room: 'workspace',
      position: [-3.35, 0, -4.8],
      approach: [-3.35, 0, -4.0],
      radius: 1.6,
    },
    'tech-desk': {
      id: 'tech-desk',
      label: 'Zara — Technical Assistant',
      subtitle: 'Engineering support, tooling & system diagnostics',
      room: 'workspace',
      position: [3.85, 0, -4.8],
      approach: [3.85, 0, -4.0],
      radius: 1.6,
    },
    'meeting-assistant-desk': {
      id: 'meeting-assistant-desk',
      label: 'Sam — Meeting Assistant',
      subtitle: 'Meeting notes, agenda prep & follow-up tracking',
      room: 'workspace',
      position: [2.15, 0, 0.7],
      approach: [2.15, 0, 1.5],
      radius: 1.6,
    },
    'conference-room': {
      id: 'conference-room',
      label: 'Conference Room',
      subtitle: 'Live team meetings & collaborative discussion',
      room: 'conference-room',
      position: [-10.1, 0, -5],
      approach: [-7.1, 0, -2.5],
      radius: 3.6,
    },
    'rejoin-zone': {
      id: 'rejoin-zone',
      label: 'RE:JOIN Zone',
      subtitle: 'Missed-meeting summaries, decisions & action items',
      room: 'workspace',
      position: [0, 0, 6.5],
      approach: [0, 0, 6.5],
      radius: 1.3,
    },
    'memory-wall': {
      id: 'memory-wall',
      label: 'Memory Wall',
      subtitle: 'Meeting titles, timelines & team outcomes',
      room: 'workspace',
      position: [0.5, 1.55, -9.86],
      approach: [0.5, 0, -8.7],
      radius: 2.6,
    },
  }
  for (const [id, def] of Object.entries(defs)) {
    const existing = base[id]
    base[id] = existing
      ? { ...existing, label: def.label, subtitle: def.subtitle }
      : { ...def, description: def.subtitle }
  }
  return base
})()

const tmpFwd = new THREE.Vector3()
const tmpUp = new THREE.Vector3()
const tmpCamPos = new THREE.Vector3()
const tmpCamQuat = new THREE.Quaternion()
const tmpAnchorQuatInv = new THREE.Quaternion()
const tmpDelta = new THREE.Vector3()

/** Office-local yaw (Player convention: forward = (-sin yaw, -cos yaw)) of the phone's view. */
function viewYawInOffice(camera, anchorQuat) {
  if (camera.parent) {
    camera.getWorldQuaternion(tmpCamQuat)
  } else {
    tmpCamQuat.copy(camera.quaternion)
  }
  tmpFwd.set(0, 0, -1).applyQuaternion(tmpCamQuat)
  tmpUp.set(0, 1, 0).applyQuaternion(tmpCamQuat)
  tmpFwd.add(tmpUp)
  tmpAnchorQuatInv.copy(anchorQuat).invert()
  tmpFwd.applyQuaternion(tmpAnchorQuatInv)
  return Math.atan2(-tmpFwd.x, -tmpFwd.z)
}

function getCameraWorldPosition(camera, out) {
  if (camera.parent) {
    return camera.getWorldPosition(out)
  }
  return out.copy(camera.position)
}

export default function ARPlayer({
  enabled,
  inputRef,
  anchorPoseRef,
  originOffset = [0, 0, 2.5],
  virtualOffsetRef,
  officeBodyRef,
  apiRef,
  onNearChange,
  onRoomChange,
}) {
  const camera = useThree((s) => s.camera)
  const playerPosRef = useRef({ x: originOffset[0], y: 0, z: originOffset[2] })
  const rawLocalRef = useRef({ x: originOffset[0], z: originOffset[2] })
  const nearIdRef = useRef(null)
  const roomIdRef = useRef(null)
  const debugRef = useRef({
    cameraWorld: { x: 0, y: 0, z: 0 },
    cameraYaw: 0,
    eyeHeight: HUMAN_EYE_HEIGHT,
    collided: false,
  })
  const resetRequestedRef = useRef(false)

  useEffect(() => {
    if (!apiRef) return
    apiRef.current = {
      respawn: () => {
        resetRequestedRef.current = true
      },
      getPosition: () => ({ ...playerPosRef.current }),
      getDebugState: () => ({
        fpp: true,
        enabled,
        position: { ...playerPosRef.current },
        rawLocal: { ...rawLocalRef.current },
        virtualOffset: virtualOffsetRef ? { ...virtualOffsetRef.current } : { x: 0, z: 0 },
        cameraWorld: { ...debugRef.current.cameraWorld },
        cameraYaw: debugRef.current.cameraYaw,
        eyeHeight: debugRef.current.eyeHeight,
        collided: debugRef.current.collided,
        room: roomIdRef.current,
        input: { ...(inputRef?.current || {}) },
      }),
    }
  })

  useFrame((_, delta) => {
    const anchor = anchorPoseRef?.current
    const vOff = virtualOffsetRef?.current
    if (!enabled || !anchor || !vOff) return

    const dt = Math.min(delta, 0.05)
    const scale = Math.max(0.01, anchor.scale || 1)
    const isLifeSize = scale >= 0.5

    // 1. Track WebXR camera pose relative to the placed office anchor
    getCameraWorldPosition(camera, tmpCamPos)
    debugRef.current.cameraWorld = {
      x: Number(tmpCamPos.x.toFixed(3)),
      y: Number(tmpCamPos.y.toFixed(3)),
      z: Number(tmpCamPos.z.toFixed(3)),
    }

    tmpDelta.copy(tmpCamPos).sub(anchor.position)
    tmpAnchorQuatInv.copy(anchor.quaternion).invert()
    tmpDelta.applyQuaternion(tmpAnchorQuatInv).divideScalar(scale)

    const rawLocalX = originOffset[0] + tmpDelta.x
    const rawLocalZ = originOffset[2] + tmpDelta.z
    rawLocalRef.current = { x: rawLocalX, z: rawLocalZ }

    if (resetRequestedRef.current) {
      vOff.x = isLifeSize ? originOffset[0] - rawLocalX : 0
      vOff.z = isLifeSize ? originOffset[2] - rawLocalZ : 0
      resetRequestedRef.current = false
    }

    // 2. Compute camera-relative joystick displacement in office-local metres
    const yaw = viewYawInOffice(camera, anchor.quaternion)
    debugRef.current.cameraYaw = Number(yaw.toFixed(3))

    let stepX = 0
    let stepZ = 0
    const { x: jx = 0, y: jy = 0 } = inputRef?.current || {}
    const mag = Math.min(1, Math.hypot(jx, jy))
    if (mag >= DEAD_ZONE) {
      const moveYaw = yaw - Math.atan2(jx, jy)
      const dirX = -Math.sin(moveYaw)
      const dirZ = -Math.cos(moveYaw)
      const speed = AR_WALK_SPEED * (mag >= SPRINT_AT ? AR_SPRINT_MULTIPLIER : 1)
      const dist = speed * dt * mag
      stepX = dirX * dist
      stepZ = dirZ * dist
    }

    // 3. Apply sub-stepped wall & furniture collision resolution
    const steps = 2
    const curStartX = isLifeSize ? rawLocalX + vOff.x : originOffset[0] + vOff.x
    const curStartZ = isLifeSize ? rawLocalZ + vOff.z : originOffset[2] + vOff.z
    const targetX = curStartX + stepX
    const targetZ = curStartZ + stepZ
    let simX = curStartX
    let simZ = curStartZ
    let hitWall = false

    for (let s = 0; s < steps; s += 1) {
      const candX = simX + stepX / steps
      const candZ = simZ + stepZ / steps
      const resolved = resolveCircleAABBCollision(candX, candZ, PLAYER_RADIUS, COLLIDERS, OFFICE_BOUNDS)
      if (Math.abs(resolved.x - candX) > 1e-4 || Math.abs(resolved.z - candZ) > 1e-4) {
        hitWall = true
      }
      simX = resolved.x
      simZ = resolved.z
    }
    if (Math.abs(simX - targetX) > 1e-4 || Math.abs(simZ - targetZ) > 1e-4) {
      hitWall = true
    }

    vOff.x = isLifeSize ? simX - rawLocalX : simX - originOffset[0]
    vOff.z = isLifeSize ? simZ - rawLocalZ : simZ - originOffset[2]
    debugRef.current.collided = hitWall

    // Keep camera at realistic human eye height (1.55 m above floor) in 1:1 FPP mode
    const eyeYOffset = isLifeSize ? (tmpCamPos.y - anchor.position.y) / scale - HUMAN_EYE_HEIGHT : 0
    debugRef.current.eyeHeight = isLifeSize ? HUMAN_EYE_HEIGHT : Number(((tmpCamPos.y - anchor.position.y) / scale).toFixed(2))

    if (officeBodyRef?.current) {
      officeBodyRef.current.position.set(
        -originOffset[0] - vOff.x,
        -originOffset[1] + eyeYOffset,
        -originOffset[2] - vOff.z,
      )
    }

    playerPosRef.current.x = simX
    playerPosRef.current.y = 0
    playerPosRef.current.z = simZ

    // 4. Proximity interaction & room tracking across all 8 Checkpoint 2 stations
    if (onNearChange) {
      const near = findNearestInteractable(playerPosRef.current, AR_INTERACTION_POINTS)
      const id = near ? near.id : null
      if (id !== nearIdRef.current) {
        nearIdRef.current = id
        if (near) {
          onNearChange({
            id: near.id,
            label: near.label,
            subtitle: near.subtitle || near.description || '',
            description: near.description || '',
            room: near.room || '',
          })
        } else {
          onNearChange(null)
        }
      }
    }

    if (onRoomChange) {
      const room = getRoomAt(simX, simZ)
      const nextRoomId = room ? room.id : null
      if (nextRoomId !== roomIdRef.current) {
        roomIdRef.current = nextRoomId
        onRoomChange(room ? { id: room.id, label: room.label } : null)
      }
    }
  })

  // First-person AR: no visible third-person mesh or beacon is rendered.
  return null
}
