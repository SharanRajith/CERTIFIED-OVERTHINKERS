/**
 * ARJoystick.jsx — on-screen virtual joystick for moving the player in AR (touch, pen or mouse).
 *
 * Writes the stick deflection into `inputRef.current = { x, y }`, both in [-1, 1]
 * (x = right, y = up/forward on screen). No React state per move, so dragging never
 * re-renders the overlay.
 *
 * The element carries `data-ar-ui`, so ARControls cancels the WebXR 'beforexrselect' event for
 * it: dragging the stick never places the office or selects a room behind it.
 */
import { useEffect, useRef } from 'react'

const RANGE = 46 // px the knob can travel from the centre

export default function ARJoystick({ inputRef, label = 'Move' }) {
  const baseRef = useRef(null)
  const knobRef = useRef(null)
  const pointerRef = useRef(null)

  useEffect(() => {
    const base = baseRef.current
    if (!base) return undefined

    const setKnob = (dx, dy) => {
      if (knobRef.current) knobRef.current.style.transform = `translate(${dx}px, ${dy}px)`
    }
    const release = () => {
      pointerRef.current = null
      inputRef.current = { x: 0, y: 0 }
      setKnob(0, 0)
      base.classList.remove('is-active')
    }
    const update = (clientX, clientY) => {
      const r = base.getBoundingClientRect()
      let dx = clientX - (r.left + r.width / 2)
      let dy = clientY - (r.top + r.height / 2)
      const len = Math.hypot(dx, dy)
      if (len > RANGE) {
        dx = (dx / len) * RANGE
        dy = (dy / len) * RANGE
      }
      setKnob(dx, dy)
      inputRef.current = { x: dx / RANGE, y: -dy / RANGE }
    }
    const onDown = (event) => {
      if (pointerRef.current !== null) return
      event.preventDefault()
      event.stopPropagation()
      pointerRef.current = event.pointerId
      try {
        base.setPointerCapture?.(event.pointerId)
      } catch {
        // some WebXR DOM overlay browsers reject setPointerCapture
      }
      base.classList.add('is-active')
      update(event.clientX, event.clientY)
    }
    const onMove = (event) => {
      if (event.pointerId !== pointerRef.current) return
      event.preventDefault()
      event.stopPropagation()
      update(event.clientX, event.clientY)
    }
    const onUp = (event) => {
      if (event.pointerId === pointerRef.current) release()
    }
    // Touch fallback for WebXR DOM Overlay when pointermove/pointercapture is interrupted
    const onTouchStart = (event) => {
      if (pointerRef.current !== null) return
      const t = event.changedTouches[0]
      if (!t) return
      event.preventDefault()
      event.stopPropagation()
      pointerRef.current = `touch:${t.identifier}`
      base.classList.add('is-active')
      update(t.clientX, t.clientY)
    }
    const onTouchMove = (event) => {
      if (typeof pointerRef.current !== 'string' || !pointerRef.current.startsWith('touch:')) return
      const id = Number(pointerRef.current.slice(6))
      const t = Array.from(event.touches).find((item) => item.identifier === id) || event.changedTouches[0]
      if (!t) return
      event.preventDefault()
      event.stopPropagation()
      update(t.clientX, t.clientY)
    }
    const onTouchEnd = (event) => {
      if (typeof pointerRef.current !== 'string' || !pointerRef.current.startsWith('touch:')) return
      const id = Number(pointerRef.current.slice(6))
      if (Array.from(event.changedTouches).some((item) => item.identifier === id)) release()
    }

    base.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    base.addEventListener('touchstart', onTouchStart, { passive: false })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd)
    window.addEventListener('touchcancel', onTouchEnd)
    return () => {
      base.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      base.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchEnd)
      inputRef.current = { x: 0, y: 0 }
    }
  }, [inputRef])

  return (
    <div className="ar-joystick" data-ar-ui>
      <div ref={baseRef} className="ar-joystick__base" role="application" aria-label="Movement joystick: drag to walk">
        <div ref={knobRef} className="ar-joystick__knob" />
      </div>
      <span className="ar-joystick__label">{label}</span>
    </div>
  )
}
