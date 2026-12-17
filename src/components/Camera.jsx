/**
 * Camera.jsx — Third-person follow & orbit camera for RE:JOIN AI (Member 2).
 *
 * USAGE (inside <Canvas>):
 *   <Camera targetRef={playerPositionRef} cameraStateRef={cameraStateRef} keysRef={keysRef} />
 */
import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { OFFICE_BOUNDS } from '../scenes/Office'

export default function Camera({
  targetRef,
  cameraStateRef,
  keysRef,
  bounds = OFFICE_BOUNDS,
  smoothness = 9,
}) {
  const { camera } = useThree()
  const desiredPosRef = useRef(new THREE.Vector3(-10.5, 4.2, 13.5))
  const lookAtTargetRef = useRef(new THREE.Vector3(-10.5, 1.35, 8.4))

  useFrame((_, delta) => {
    if (!targetRef?.current || !cameraStateRef?.current) return

    const dt = Math.min(delta, 0.05)

    // Keyboard Q/R fallback for trackpad users
    if (keysRef?.current) {
      const rotateSpeed = 2.0
      if (keysRef.current.rotateLeft) cameraStateRef.current.yaw += rotateSpeed * dt
      if (keysRef.current.rotateRight) cameraStateRef.current.yaw -= rotateSpeed * dt
    }

    const { yaw, pitch, distance } = cameraStateRef.current
    const playerPos = targetRef.current

    const horizontalDist = Math.cos(pitch) * distance
    const verticalOffset = Math.sin(pitch) * distance + 1.15

    let camX = playerPos.x + Math.sin(yaw) * horizontalDist
    let camZ = playerPos.z + Math.cos(yaw) * horizontalDist
    const camY = Math.max(1.0, playerPos.y + verticalOffset)

    if (bounds) {
      // Allow slight overhang south of cutaway facade so camera never crushes at entrance
      camX = Math.max(bounds.minX - 0.5, Math.min(bounds.maxX + 0.5, camX))
      camZ = Math.max(bounds.minZ - 0.5, Math.min(bounds.maxZ + 4.0, camZ))
    }

    desiredPosRef.current.set(camX, camY, camZ)
    const alpha = 1 - Math.exp(-smoothness * dt)
    camera.position.lerp(desiredPosRef.current, alpha)

    lookAtTargetRef.current.set(playerPos.x, playerPos.y + 1.35, playerPos.z)
    camera.lookAt(lookAtTargetRef.current)
  })

  return null
}
