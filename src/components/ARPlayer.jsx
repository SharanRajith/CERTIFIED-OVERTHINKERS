/**
 * ARPlayer.jsx — puts Member 2's existing <Player/> into the AR office and drives it from the
 * on-screen joystick.
 *
 * Render it as a CHILD of <Office/> (inside the placed, scaled office group): the player then uses
 * the office's own coordinate system (metres, SPAWN_POINT, COLLIDERS, OFFICE_BOUNDS) and inherits
 * the office's real-world anchor, position, rotation and scale automatically.
 *
 * Player.jsx is reused unchanged. It reads
 *   keysRef.current        { forward, backward, left, right, sprint }
 *   cameraStateRef.current { yaw }   (movement is relative to this yaw)
 * so this component maps the analogue stick onto them:
 *   - direction: "stick up" = away from the phone, measured in the office's coordinate system
 *     (phone view direction transformed into office-local space), so it stays intuitive whatever
 *     way the office was placed or rotated;
 *   - speed: light push walks, full push jogs (Player's sprint multiplier).
 *
 * The AR camera is the phone itself and is never moved by code (that would fight ARCore tracking).
 * To keep the player easy to find in the miniature, a small beacon floats above the walls over
 * the player's head.
 */
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import Player from './Player'
import { findNearestInteractable } from './Interaction'
import { SPAWN_POINT, SPAWN_YAW, WALL_HEIGHT } from '../scenes/Office'

export const AR_WALK_SPEED = 3.0 // office metres / second (≈ 24 cm/s in the room at 1:13)
export const AR_SPRINT_MULTIPLIER = 1.6
const DEAD_ZONE = 0.18
const SPRINT_AT = 0.85

const tmpFwd = new THREE.Vector3()
const tmpUp = new THREE.Vector3()
const tmpQuat = new THREE.Quaternion()
const beaconMat = new THREE.MeshBasicMaterial({ color: '#19c2b0' })
const ringMat = new THREE.MeshBasicMaterial({ color: '#19c2b0', transparent: true, opacity: 0.85, side: THREE.DoubleSide })

/** Office-local yaw (Player convention: forward = (-sin yaw, -cos yaw)) of the phone's view. */
function viewYawInOffice(camera, office) {
  // forward + up, both in world space: stays well-defined whether the phone looks across the
  // table (forward is horizontal) or straight down onto it (up then points "into" the screen top)
  camera.getWorldDirection(tmpFwd)
  tmpUp.set(0, 1, 0).applyQuaternion(camera.getWorldQuaternion(tmpQuat))
  tmpFwd.add(tmpUp)
  office.getWorldQuaternion(tmpQuat).invert()
  tmpFwd.applyQuaternion(tmpQuat)
  return Math.atan2(-tmpFwd.x, -tmpFwd.z)
}

/** Sets Player's keys / yaw from the joystick each frame. Mounted before <Player/> so it runs first. */
function JoystickDriver({ inputRef, enabled, officeRef, keysRef, cameraStateRef, positionRef, onNearChange }) {
  const camera = useThree((s) => s.camera)
  const nearIdRef = useRef(null)

  useFrame(() => {
    const keys = keysRef.current
    const { x = 0, y = 0 } = inputRef?.current || {}
    const m = Math.min(1, Math.hypot(x, y))
    const office = officeRef?.current

    if (!enabled || !office || m < DEAD_ZONE) {
      keys.forward = keys.backward = keys.left = keys.right = keys.sprint = false
    } else {
      // stick angle measured clockwise from "up"; Player turns forward into right as yaw decreases
      cameraStateRef.current.yaw = viewYawInOffice(camera, office) - Math.atan2(x, y)
      keys.forward = true
      keys.backward = keys.left = keys.right = false
      keys.sprint = m >= SPRINT_AT
    }

    if (onNearChange) {
      const near = findNearestInteractable(positionRef.current)
      const id = near ? near.id : null
      if (id !== nearIdRef.current) {
        nearIdRef.current = id
        onNearChange(near ? { id: near.id, label: near.label } : null)
      }
    }
  })
  return null
}

/** Bobbing marker above the walls + ground ring, so the 13 cm player is easy to spot. */
function PlayerBeacon({ positionRef, visible }) {
  const groupRef = useRef()
  const pinRef = useRef()
  useFrame(({ clock }) => {
    const g = groupRef.current
    if (!g) return
    g.visible = visible
    const p = positionRef.current
    g.position.set(p.x, 0, p.z)
    if (pinRef.current) pinRef.current.position.y = WALL_HEIGHT + 0.9 + Math.sin(clock.elapsedTime * 3) * 0.18
  })
  return (
    <group ref={groupRef} name="ar-player-beacon">
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} material={ringMat}>
        <ringGeometry args={[0.42, 0.55, 32]} />
      </mesh>
      <group ref={pinRef}>
        <mesh rotation={[Math.PI, 0, 0]} position={[0, -0.25, 0]} material={beaconMat}>
          <coneGeometry args={[0.32, 0.7, 14]} />
        </mesh>
        <mesh position={[0, 0.22, 0]} material={beaconMat}>
          <sphereGeometry args={[0.3, 14, 10]} />
        </mesh>
      </group>
    </group>
  )
}

/**
 * Props:
 *   inputRef      joystick { x, y } ref (from <ARJoystick/>)
 *   enabled       movement allowed (office placed, no blocking UI)
 *   officeRef     ref to the placed office group (for the phone → office direction transform)
 *   showBeacon    draw the locator beacon
 *   apiRef        receives { respawn() }
 *   onNearChange  ({ id, label } | null) when the nearest interaction point changes
 */
export default function ARPlayer({ inputRef, enabled, officeRef, showBeacon = true, apiRef, onNearChange }) {
  const positionRef = useRef({ x: SPAWN_POINT[0], y: SPAWN_POINT[1], z: SPAWN_POINT[2] })
  const keysRef = useRef({ forward: false, backward: false, left: false, right: false, sprint: false })
  const cameraStateRef = useRef({ yaw: SPAWN_YAW })

  useEffect(() => {
    if (!apiRef) return
    apiRef.current = {
      respawn: () => {
        positionRef.current.x = SPAWN_POINT[0]
        positionRef.current.y = SPAWN_POINT[1]
        positionRef.current.z = SPAWN_POINT[2]
      },
      getPosition: () => ({ ...positionRef.current }),
    }
  })

  return (
    <group name="ar-player">
      <JoystickDriver
        inputRef={inputRef}
        enabled={enabled}
        officeRef={officeRef}
        keysRef={keysRef}
        cameraStateRef={cameraStateRef}
        positionRef={positionRef}
        onNearChange={onNearChange}
      />
      <Player
        positionRef={positionRef}
        keysRef={keysRef}
        cameraStateRef={cameraStateRef}
        disabled={!enabled}
        walkSpeed={AR_WALK_SPEED}
        sprintMultiplier={AR_SPRINT_MULTIPLIER}
      />
      <PlayerBeacon positionRef={positionRef} visible={showBeacon} />
    </group>
  )
}
