/**
 * Player.jsx — Controllable employee avatar with WASD movement and collision (Member 2).
 *
 * Defaults directly to Member 1's Office exports:
 *   SPAWN_POINT, SPAWN_YAW, COLLIDERS, OFFICE_BOUNDS
 *
 * USAGE (inside <Canvas> or inside <Office>):
 *   <Player positionRef={playerPositionRef} keysRef={keysRef} cameraStateRef={cameraStateRef} />
 */
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { COLLIDERS, OFFICE_BOUNDS, SPAWN_POINT, SPAWN_YAW, getRoomAt } from '../scenes/Office'

function extractBoxBounds(box) {
  if (Array.isArray(box.min) && Array.isArray(box.max)) {
    return {
      minX: box.min[0],
      minZ: box.min[1],
      maxX: box.max[0],
      maxZ: box.max[1],
    }
  }
  return {
    minX: box.minX,
    minZ: box.minZ,
    maxX: box.maxX,
    maxZ: box.maxZ,
  }
}

/**
 * Resolves circle-vs-AABB overlap against Member 1's COLLIDERS and OFFICE_BOUNDS,
 * allowing smooth wall and furniture sliding.
 */
export function resolveCircleAABBCollision(
  x,
  z,
  radius = 0.3,
  colliders = COLLIDERS,
  bounds = OFFICE_BOUNDS,
) {
  let nextX = x
  let nextZ = z

  if (bounds) {
    nextX = Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, nextX))
    nextZ = Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, nextZ))
  }

  for (let i = 0; i < colliders.length; i += 1) {
    const { minX, minZ, maxX, maxZ } = extractBoxBounds(colliders[i])
    const closestX = Math.max(minX, Math.min(nextX, maxX))
    const closestZ = Math.max(minZ, Math.min(nextZ, maxZ))

    const dx = nextX - closestX
    const dz = nextZ - closestZ
    const distSq = dx * dx + dz * dz

    if (distSq < radius * radius) {
      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq)
        const overlap = radius - dist
        nextX += (dx / dist) * overlap
        nextZ += (dz / dist) * overlap
      } else {
        const penLeft = Math.abs(nextX - minX)
        const penRight = Math.abs(maxX - nextX)
        const penTop = Math.abs(nextZ - minZ)
        const penBottom = Math.abs(maxZ - nextZ)
        const minPen = Math.min(penLeft, penRight, penTop, penBottom)

        if (minPen === penLeft) nextX = minX - radius
        else if (minPen === penRight) nextX = maxX + radius
        else if (minPen === penTop) nextZ = minZ - radius
        else nextZ = maxZ + radius
      }
    }
  }

  return { x: nextX, z: nextZ }
}

export default function Player({
  positionRef,
  initialPosition = SPAWN_POINT,
  initialYaw = SPAWN_YAW,
  keysRef,
  cameraStateRef,
  colliders = COLLIDERS,
  bounds = OFFICE_BOUNDS,
  disabled = false,
  walkSpeed = 4.8,
  sprintMultiplier = 1.45,
  playerRadius = 0.3,
  onMove,
  onRoomChange,
}) {
  const groupRef = useRef()
  const leftArmRef = useRef()
  const rightArmRef = useRef()
  const leftLegRef = useRef()
  const rightLegRef = useRef()
  const walkPhaseRef = useRef(0)
  const headingRef = useRef(initialYaw)
  const currentRoomRef = useRef(null)

  useFrame((_, delta) => {
    if (!groupRef.current || !positionRef?.current) return

    const dt = Math.min(delta, 0.05)
    let moveForward = 0
    let moveRight = 0

    if (!disabled && keysRef?.current) {
      if (keysRef.current.forward) moveForward += 1
      if (keysRef.current.backward) moveForward -= 1
      if (keysRef.current.right) moveRight += 1
      if (keysRef.current.left) moveRight -= 1
    }

    const isMoving = moveForward !== 0 || moveRight !== 0

    if (isMoving) {
      const yaw = cameraStateRef?.current?.yaw ?? 0
      const forwardX = -Math.sin(yaw)
      const forwardZ = -Math.cos(yaw)
      const rightX = Math.cos(yaw)
      const rightZ = -Math.sin(yaw)

      let dirX = forwardX * moveForward + rightX * moveRight
      let dirZ = forwardZ * moveForward + rightZ * moveRight
      const len = Math.hypot(dirX, dirZ) || 1
      dirX /= len
      dirZ /= len

      const speed = walkSpeed * (keysRef?.current?.sprint ? sprintMultiplier : 1)

      // Sub-step movement to keep thin 0.15 m walls rock-solid even at sprint speed
      const steps = 2
      let curX = positionRef.current.x
      let curZ = positionRef.current.z
      for (let s = 0; s < steps; s += 1) {
        const candX = curX + (dirX * speed * dt) / steps
        const candZ = curZ + (dirZ * speed * dt) / steps
        const resolved = resolveCircleAABBCollision(candX, candZ, playerRadius, colliders, bounds)
        curX = resolved.x
        curZ = resolved.z
      }

      positionRef.current.x = curX
      positionRef.current.z = curZ

      const targetAngle = Math.atan2(dirX, dirZ)
      let diff = targetAngle - headingRef.current
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      headingRef.current += diff * Math.min(1, 12 * dt)

      walkPhaseRef.current += dt * (keysRef?.current?.sprint ? 14 : 10)

      if (onMove) onMove(curX, curZ)

      if (onRoomChange) {
        const room = getRoomAt(curX, curZ)
        const roomId = room ? room.id : null
        if (roomId !== currentRoomRef.current) {
          currentRoomRef.current = roomId
          onRoomChange(room)
        }
      }
    } else {
      walkPhaseRef.current = THREE.MathUtils.lerp(walkPhaseRef.current, 0, 0.15)
    }

    groupRef.current.position.set(
      positionRef.current.x,
      positionRef.current.y,
      positionRef.current.z,
    )
    groupRef.current.rotation.y = headingRef.current

    const swing = isMoving ? Math.sin(walkPhaseRef.current) * 0.55 : 0
    if (leftArmRef.current) leftArmRef.current.rotation.x = swing
    if (rightArmRef.current) rightArmRef.current.rotation.x = -swing
    if (leftLegRef.current) leftLegRef.current.rotation.x = -swing * 0.85
    if (rightLegRef.current) rightLegRef.current.rotation.x = swing * 0.85
  })

  return (
    <group ref={groupRef} name="employee-avatar" position={initialPosition}>
      {/* Floor shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <circleGeometry args={[0.36, 20]} />
        <meshBasicMaterial color="#0f172a" transparent opacity={0.28} />
      </mesh>

      {/* Left Leg */}
      <group ref={leftLegRef} position={[-0.12, 0.54, 0]}>
        <mesh position={[0, -0.26, 0]} castShadow>
          <boxGeometry args={[0.15, 0.52, 0.17]} />
          <meshStandardMaterial color="#1e293b" roughness={0.8} />
        </mesh>
      </group>

      {/* Right Leg */}
      <group ref={rightLegRef} position={[0.12, 0.54, 0]}>
        <mesh position={[0, -0.26, 0]} castShadow>
          <boxGeometry args={[0.15, 0.52, 0.17]} />
          <meshStandardMaterial color="#1e293b" roughness={0.8} />
        </mesh>
      </group>

      {/* Torso (Dunder Mifflin crisp shirt + blue tie + ID badge) */}
      <mesh position={[0, 0.88, 0]} castShadow>
        <boxGeometry args={[0.46, 0.58, 0.25]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.88, 0.132]}>
        <boxGeometry args={[0.08, 0.38, 0.02]} />
        <meshStandardMaterial color="#1f3a68" roughness={0.5} />
      </mesh>
      <mesh position={[0.13, 0.98, 0.132]}>
        <boxGeometry args={[0.09, 0.12, 0.02]} />
        <meshStandardMaterial color="#19c2b0" emissive="#0d6f66" emissiveIntensity={0.4} />
      </mesh>

      {/* Left Arm */}
      <group ref={leftArmRef} position={[-0.31, 1.1, 0]}>
        <mesh position={[0, -0.22, 0]} castShadow>
          <boxGeometry args={[0.13, 0.46, 0.14]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
        </mesh>
      </group>

      {/* Right Arm */}
      <group ref={rightArmRef} position={[0.31, 1.1, 0]}>
        <mesh position={[0, -0.22, 0]} castShadow>
          <boxGeometry args={[0.13, 0.46, 0.14]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
        </mesh>
      </group>

      {/* Head */}
      <mesh position={[0, 1.4, 0]} castShadow>
        <sphereGeometry args={[0.21, 16, 16]} />
        <meshStandardMaterial color="#fde68a" roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.5, -0.02]} castShadow>
        <sphereGeometry args={[0.215, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial color="#3f2e21" roughness={0.85} />
      </mesh>
      <mesh position={[-0.07, 1.42, 0.185]}>
        <sphereGeometry args={[0.025, 8, 8]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.07, 1.42, 0.185]}>
        <sphereGeometry args={[0.025, 8, 8]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
    </group>
  )
}
