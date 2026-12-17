/**
 * Controls.jsx — Input & camera orbit state for RE:JOIN AI (Member 2).
 *
 * USAGE (Member 4 — in App.jsx):
 *   const { keysRef, cameraStateRef, isDragging, bindPointerHandlers, resetCamera } = useControls({
 *     disabled: Boolean(activePanel),
 *     onInteract: () => nearest && setActivePanel(nearest.id),
 *     onEscape: () => setActivePanel(null),
 *   })
 *
 * Supports:
 * - WASD / Arrow keys: camera-relative movement
 * - Shift: sprint
 * - Pointer drag on canvas + Q/R keys: camera yaw/pitch rotation
 * - Mouse wheel: camera zoom
 * - E: interact with nearby object (debounced, ignores typing in inputs)
 * - Escape: close active panel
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

  const [isDragging, setIsDragging] = useState(false)

  const resetKeys = useCallback(() => {
    Object.keys(keysRef.current).forEach((k) => {
      keysRef.current[k] = false
    })
  }, [])

  useEffect(() => {
    if (disabled) resetKeys()
  }, [disabled, resetKeys])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (isTypingTarget(event.target)) return

      if (KEY_BINDINGS.close.includes(event.code)) {
        if (onEscape) onEscape()
        return
      }

      if (disabled) return

      if (KEY_BINDINGS.interact.includes(event.code)) {
        if (!event.repeat && onInteract) {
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

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', resetKeys)

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', resetKeys)
    }
  }, [disabled, onInteract, onEscape, resetKeys])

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
      onPointerUp: () => {
        cameraStateRef.current.isDragging = false
        setIsDragging(false)
      },
      onPointerLeave: () => {
        cameraStateRef.current.isDragging = false
        setIsDragging(false)
      },
      onWheel: (e) => {
        if (disabled) return
        cameraStateRef.current.distance = Math.max(
          3.2,
          Math.min(13.0, cameraStateRef.current.distance + e.deltaY * 0.004),
        )
      },
    }),
    [disabled],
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
