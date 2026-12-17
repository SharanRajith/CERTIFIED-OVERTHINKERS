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
    const update = (event) => {
      const r = base.getBoundingClientRect()
      let dx = event.clientX - (r.left + r.width / 2)
      let dy = event.clientY - (r.top + r.height / 2)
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
      pointerRef.current = event.pointerId
      base.setPointerCapture?.(event.pointerId)
      base.classList.add('is-active')
      update(event)
    }
    const onMove = (event) => {
      if (event.pointerId !== pointerRef.current) return
      event.preventDefault()
      update(event)
    }
    const onUp = (event) => {
      if (event.pointerId === pointerRef.current) release()
    }

    base.addEventListener('pointerdown', onDown)
    base.addEventListener('pointermove', onMove)
    base.addEventListener('pointerup', onUp)
    base.addEventListener('pointercancel', onUp)
    base.addEventListener('lostpointercapture', onUp)
    return () => {
      base.removeEventListener('pointerdown', onDown)
      base.removeEventListener('pointermove', onMove)
      base.removeEventListener('pointerup', onUp)
      base.removeEventListener('pointercancel', onUp)
      base.removeEventListener('lostpointercapture', onUp)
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
