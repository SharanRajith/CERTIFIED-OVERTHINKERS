/**
 * ARPlayer.jsx — First-Person Perspective (FPP) AR locomotion, eye-height, collision & prompts.
 *
 * Uses Member 1's canonical `INTERACTION_POINTS`, `COLLIDERS`, `OFFICE_BOUNDS`, `getRoomAt`
 * from `../scenes/Office`, Member 2's `resolveCircleAABBCollision` from `./Player`, and
 * `findNearestInteractable` + `INTERACTION_REGISTRY` from `./Interaction`.
 *
 * In AR mode the device's WebXR camera IS the user's eyes: no third-person avatar mesh or
 * floating beacon is rendered.
 */
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { resolveCircleAABBCollision } from './Player'
import { findNearestInteractable, INTERACTION_REGISTRY } from './Interaction'
import { COLLIDERS, OFFICE_BOUNDS, INTERACTION_POINTS, getRoomAt } from '../scenes/Office'

export const AR_WALK_SPEED = 3.2 // office metres / second
export const AR_SPRINT_MULTIPLIER = 1.55
export const HUMAN_EYE_HEIGHT = 1.55 // metres above virtual floor at 1:1 scale
const PLAYER_RADIUS = 0.3
const DEAD_ZONE = 0.16
const SPRINT_AT = 0.85

const AR_STATION_LABELS = {
  'receptionist-desk': 'Alex — Receptionist',
  'project-manager-desk': 'Maya — Project Manager',
  'hr-desk': 'Ryan — HR Assistant',
  'tech-desk': 'Zara — Technical Assistant',
  'meeting-assistant-desk': 'Sam — Meeting Assistant',
  'conference-room': 'Conference Room',
  'rejoin-zone': 'RE:JOIN Zone',
  'memory-wall': 'Memory Wall',
}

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
  const pendingTargetRef = useRef(null)

  useEffect(() => {
    if (!apiRef) return
    apiRef.current = {
      respawn: () => {
        pendingTargetRef.current = [originOffset[0], originOffset[2]]
      },
      teleportTo: (x, z) => {
        pendingTargetRef.current = [x, z]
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
    if (!anchor || !vOff) return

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

    if (pendingTargetRef.current) {
      const [tx, tz] = pendingTargetRef.current
      const safe = resolveCircleAABBCollision(tx, tz, PLAYER_RADIUS, COLLIDERS, OFFICE_BOUNDS)
      vOff.x = isLifeSize ? safe.x - rawLocalX : safe.x - originOffset[0]
      vOff.z = isLifeSize ? safe.z - rawLocalZ : safe.z - originOffset[2]
      pendingTargetRef.current = null
    }

    // 2. Compute camera-relative joystick displacement in office-local metres when active
    const yaw = viewYawInOffice(camera, anchor.quaternion)
    debugRef.current.cameraYaw = Number(yaw.toFixed(3))

    let stepX = 0
    let stepZ = 0
    if (enabled) {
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
    debugRef.current.eyeHeight = isLifeSize
      ? HUMAN_EYE_HEIGHT
      : Number(((tmpCamPos.y - anchor.position.y) / scale).toFixed(2))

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
    if (onNearChange && enabled) {
      const near = findNearestInteractable(playerPosRef.current, INTERACTION_POINTS)
      const id = near ? near.id : null
      if (id !== nearIdRef.current) {
        nearIdRef.current = id
        if (near) {
          const meta = INTERACTION_REGISTRY[near.id] || {}
          onNearChange({
            id: near.id,
            label: AR_STATION_LABELS[near.id] || meta.label || near.label || near.id,
            subtitle: near.subtitle || meta.subtitle || near.description || '',
            description: near.description || '',
            room: near.room || '',
            position: near.position,
          })
        } else {
          onNearChange(null)
        }
      }
    }

    if (onRoomChange && enabled) {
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
