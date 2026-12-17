/**
 * Controls.jsx — Input & camera orbit state for RE:JOIN AI (Member 2).
 *
 * Supports:
 * - WASD / Arrow keys: camera-relative movement
 * - Shift: sprint
 * - Pointer drag on canvas + Q/R keys: camera yaw/pitch rotation
 * - Mouse wheel: camera zoom
 * - E: interact with nearby object (repeat-guarded & cooldown-debounced, ignores input fields)
 * - Escape: close active panel (preserves player position and camera orbit state)
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { SPAWN_YAW } from '../scenes/Office'

export const KEY_BINDINGS = {
  forward: ['KeyW', 'ArrowUp'],
  backward: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  rotateLeft: ['KeyQ'],
  rotateRight: ['KeyR'],
  interact: ['KeyE'],
  close: ['Escape'],
}

function isTypingTarget(target) {
  if (!target) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

export function useControls({
  disabled = false,
  onInteract,
  onEscape,
  interactCooldownMs = 220,
  initialYaw = SPAWN_YAW + Math.PI, // behind spawn facing north (-Z)
  initialPitch = 0.45,
  initialDistance = 6.2,
} = {}) {
  const keysRef = useRef({
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false,
    rotateLeft: false,
    rotateRight: false,
  })

  const cameraStateRef = useRef({
    yaw: initialYaw,
    pitch: initialPitch,
    distance: initialDistance,
    isDragging: false,
    lastPointerX: 0,
    lastPointerY: 0,
  })

  const lastInteractAtRef = useRef(0)
  const [isDragging, setIsDragging] = useState(false)

  const resetKeys = useCallback(() => {
    Object.keys(keysRef.current).forEach((k) => {
      keysRef.current[k] = false
    })
  }, [])

  const stopDragging = useCallback(() => {
    if (cameraStateRef.current.isDragging) {
      cameraStateRef.current.isDragging = false
      setIsDragging(false)
    }
  }, [])

  useEffect(() => {
    if (disabled) {
      resetKeys()
      stopDragging()
    }
  }, [disabled, resetKeys, stopDragging])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (isTypingTarget(event.target)) return

      if (KEY_BINDINGS.close.includes(event.code)) {
        if (!event.repeat && onEscape) onEscape()
        return
      }

      if (disabled) return

      if (KEY_BINDINGS.interact.includes(event.code)) {
        if (!event.repeat && onInteract) {
          const now = performance.now()
          if (now - lastInteractAtRef.current < interactCooldownMs) return
          lastInteractAtRef.current = now
          event.preventDefault()
          onInteract()
        }
        return
      }

      if (KEY_BINDINGS.forward.includes(event.code)) keysRef.current.forward = true
      if (KEY_BINDINGS.backward.includes(event.code)) keysRef.current.backward = true
      if (KEY_BINDINGS.left.includes(event.code)) keysRef.current.left = true
      if (KEY_BINDINGS.right.includes(event.code)) keysRef.current.right = true
      if (KEY_BINDINGS.sprint.includes(event.code)) keysRef.current.sprint = true
      if (KEY_BINDINGS.rotateLeft.includes(event.code)) keysRef.current.rotateLeft = true
      if (KEY_BINDINGS.rotateRight.includes(event.code)) keysRef.current.rotateRight = true
    }

    const onKeyUp = (event) => {
      if (KEY_BINDINGS.forward.includes(event.code)) keysRef.current.forward = false
      if (KEY_BINDINGS.backward.includes(event.code)) keysRef.current.backward = false
      if (KEY_BINDINGS.left.includes(event.code)) keysRef.current.left = false
      if (KEY_BINDINGS.right.includes(event.code)) keysRef.current.right = false
      if (KEY_BINDINGS.sprint.includes(event.code)) keysRef.current.sprint = false
      if (KEY_BINDINGS.rotateLeft.includes(event.code)) keysRef.current.rotateLeft = false
      if (KEY_BINDINGS.rotateRight.includes(event.code)) keysRef.current.rotateRight = false
    }

    const onWindowBlur = () => {
      resetKeys()
      stopDragging()
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('pointerup', stopDragging)
    window.addEventListener('blur', onWindowBlur)

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('pointerup', stopDragging)
      window.removeEventListener('blur', onWindowBlur)
    }
  }, [disabled, interactCooldownMs, onInteract, onEscape, resetKeys, stopDragging])

  const bindPointerHandlers = useCallback(
    () => ({
      onPointerDown: (e) => {
        if (disabled) return
        cameraStateRef.current.isDragging = true
        cameraStateRef.current.lastPointerX = e.clientX
        cameraStateRef.current.lastPointerY = e.clientY
        setIsDragging(true)
      },
      onPointerMove: (e) => {
        if (disabled || !cameraStateRef.current.isDragging) return
        const dx = e.clientX - cameraStateRef.current.lastPointerX
        const dy = e.clientY - cameraStateRef.current.lastPointerY
        cameraStateRef.current.lastPointerX = e.clientX
        cameraStateRef.current.lastPointerY = e.clientY

        cameraStateRef.current.yaw -= dx * 0.0065
        cameraStateRef.current.pitch = Math.max(
          0.18,
          Math.min(1.18, cameraStateRef.current.pitch + dy * 0.0055),
        )
      },
      onPointerUp: stopDragging,
      onPointerLeave: stopDragging,
      onWheel: (e) => {
        if (disabled) return
        cameraStateRef.current.distance = Math.max(
          3.2,
          Math.min(13.0, cameraStateRef.current.distance + e.deltaY * 0.004),
        )
      },
    }),
    [disabled, stopDragging],
  )

  const resetCamera = useCallback(() => {
    cameraStateRef.current.yaw = initialYaw
    cameraStateRef.current.pitch = initialPitch
    cameraStateRef.current.distance = initialDistance
  }, [initialYaw, initialPitch, initialDistance])

  return {
    keysRef,
    cameraStateRef,
    isDragging,
    bindPointerHandlers,
    resetCamera,
  }
}

export default function Controls({ onInteract, onEscape, disabled = false }) {
  useControls({ onInteract, onEscape, disabled })
  return null
}
