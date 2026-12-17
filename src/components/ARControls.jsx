/**
 * ARControls.jsx — touch-friendly DOM overlay shown on top of the camera feed during an
 * immersive-ar session (rendered through <XRDomOverlay/>).
 *
 * Every interactive element carries `data-ar-ui`; the root cancels the WebXR
 * 'beforexrselect' event for them so tapping a button never also places the office or
 * selects a room behind it.
 */
import { useEffect, useRef } from 'react'
import ARJoystick from './ARJoystick'

export default function ARControls({
  phase,
  hasSurface,
  anchored,
  scale,
  selected,
  onPlace,
  onReset,
  onScale,
  onRotate,
  onCloseInfo,
  onExit,
  joystickRef,
  nearInteraction,
  onRespawn,
}) {
  const rootRef = useRef(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return undefined
    const block = (event) => {
      if (event.target instanceof Element && event.target.closest('[data-ar-ui]')) event.preventDefault()
    }
    root.addEventListener('beforexrselect', block)
    return () => root.removeEventListener('beforexrselect', block)
  }, [])

  const placed = phase === 'placed'

  return (
    <div ref={rootRef} className="ar-hud">
      <header className="ar-hud__top">
        <div className="ar-hud__brand" data-ar-ui>
          <strong>RE:JOIN AR</strong>
          <span>Dunder Mifflin · Scranton</span>
        </div>
        <button type="button" className="ar-btn ar-btn--ghost" data-ar-ui onClick={onExit}>
          Exit AR
        </button>
      </header>

      {!placed && (
        <div className="ar-hud__hint" data-ar-ui aria-live="polite">
          {hasSurface ? (
            <>
              <strong>Surface found</strong>
              <span>Tap the screen or press PLACE OFFICE. Turn it with the arrows first if you like.</span>
            </>
          ) : (
            <>
              <span className="ar-scan-icon" aria-hidden="true" />
              <strong>Move your phone slowly to scan the floor.</strong>
              <span>Point the camera at a floor or table with good light.</span>
            </>
          )}
        </div>
      )}

      {placed && !selected && (
        <div className="ar-hud__hint ar-hud__hint--success" data-ar-ui aria-live="polite">
          <strong>✓ Office placed{anchored ? ' and anchored' : ''}</strong>
          <span>Drag the joystick to walk the employee. Tap a room to identify it.</span>
        </div>
      )}

      {placed && selected && (
        <section className="ar-info" data-ar-ui aria-live="polite">
          <div className="ar-info__head">
            <h2>{selected.label}</h2>
            <button type="button" className="ar-btn ar-btn--icon" aria-label="Close" onClick={onCloseInfo}>
              ×
            </button>
          </div>
          <p>{selected.description}</p>
          {selected.interactionId && (
            <code className="ar-info__id">interaction id: {selected.interactionId}</code>
          )}
        </section>
      )}

      {placed && joystickRef && (
        <div className="ar-move">
          {nearInteraction && (
            <div className="ar-near" data-ar-ui aria-live="polite">
              Near: <strong>{nearInteraction.label}</strong>
            </div>
          )}
          <div className="ar-move__row">
            <ARJoystick inputRef={joystickRef} />
            <button type="button" className="ar-btn ar-btn--ghost ar-move__respawn" data-ar-ui onClick={onRespawn}>
              Back to entrance
            </button>
          </div>
        </div>
      )}

      <footer className="ar-hud__bottom">
        <div className="ar-hud__row">
          <button type="button" className="ar-btn ar-btn--round" data-ar-ui aria-label="Rotate left" onClick={() => onRotate(-1)}>
            ⟲
          </button>
          {placed ? (
            <>
              <button type="button" className="ar-btn ar-btn--round" data-ar-ui aria-label="Smaller" onClick={() => onScale(-1)}>
                −
              </button>
              <span className="ar-hud__scale" data-ar-ui>
                1:{Math.round(1 / scale)}
              </span>
              <button type="button" className="ar-btn ar-btn--round" data-ar-ui aria-label="Bigger" onClick={() => onScale(1)}>
                +
              </button>
            </>
          ) : (
            <button
              type="button"
              className="ar-btn ar-btn--primary"
              data-ar-ui
              disabled={!hasSurface}
              onClick={onPlace}
            >
              PLACE OFFICE
            </button>
          )}
          <button type="button" className="ar-btn ar-btn--round" data-ar-ui aria-label="Rotate right" onClick={() => onRotate(1)}>
            ⟳
          </button>
        </div>
        {placed && (
          <button type="button" className="ar-btn ar-btn--ghost ar-btn--wide" data-ar-ui onClick={onReset}>
            Reset placement
          </button>
        )}
      </footer>
    </div>
  )
}
