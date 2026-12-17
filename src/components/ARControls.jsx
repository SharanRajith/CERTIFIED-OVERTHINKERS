/**
 * ARControls.jsx — touch-friendly DOM overlay shown on top of the camera feed during an
 * immersive-ar session (rendered through <XRDomOverlay/>).
 *
 * Every interactive element carries `data-ar-ui`; the root cancels the WebXR
 * 'beforexrselect' event for them so tapping a button, joystick, or AI panel never
 * also triggers a WebXR scene select behind it.
 */
import { useEffect, useRef } from 'react'
import ARJoystick from './ARJoystick'

export default function ARControls({
  phase,
  hasSurface,
  anchored,
  scale,
  selected,
  panelOpen = false,
  activePanel = null,
  onPlace,
  onReset,
  onScale,
  onTogglePresetScale,
  onRotate,
  onCloseInfo,
  onOpenStation,
  onExit,
  joystickRef,
  nearInteraction,
  currentRoom,
  onInspectNear,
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
    <div ref={rootRef} className={`ar-hud ${panelOpen ? 'ar-hud--panel-open' : ''}`}>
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
              <strong>Floor found — {scale >= 0.5 ? '1:1 Life-Size (30 × 20 m)' : 'Miniature Preview'}</strong>
              <span>Green ring marks your start spot in Main Workspace. Tap PLACE OFFICE to surround yourself.</span>
            </>
          ) : (
            <>
              <span className="ar-scan-icon" aria-hidden="true" />
              <strong>Move your phone slowly to scan the floor.</strong>
              <span>Aim 1.5–2 m ahead on an open floor with good light.</span>
            </>
          )}
        </div>
      )}

      {placed && !selected && !panelOpen && (
        <div className="ar-hud__hint ar-hud__hint--success" data-ar-ui aria-live="polite">
          <strong>
            ✓ {scale >= 0.5 ? '1:1 First-Person Office active' : `Miniature Office (1:${Math.round(1 / scale)})`}
            {currentRoom ? ` · ${currentRoom.label}` : ''}
            {anchored ? ' · anchored' : ''}
          </strong>
          <span>Turn phone to look around. Drag the bottom-left joystick to walk through the office.</span>
        </div>
      )}

      {placed && selected && !panelOpen && (
        <section className="ar-info" data-ar-ui aria-live="polite">
          <div className="ar-info__head">
            <h2>{selected.label}</h2>
            <button type="button" className="ar-btn ar-btn--icon" aria-label="Close" onClick={onCloseInfo}>
              ×
            </button>
          </div>
          <p>{selected.description}</p>
          <div className="ar-info__footer">
            {selected.interactionId && (
              <>
                <code className="ar-info__id">id: {selected.interactionId}</code>
                <button
                  type="button"
                  className="ar-btn ar-btn--primary ar-btn--sm"
                  data-ar-ui
                  onClick={() => onOpenStation?.(selected.interactionId)}
                >
                  Open Assistant / Zone
                </button>
              </>
            )}
          </div>
        </section>
      )}

      {placed && joystickRef && (!panelOpen || activePanel === 'rejoin-zone') && (
        <div className="ar-move">
          {nearInteraction && !panelOpen && (
            <button
              type="button"
              className="ar-near ar-near--btn"
              data-ar-ui
              aria-live="polite"
              onClick={() => onInspectNear?.()}
            >
              <span>
                Near: <strong>{nearInteraction.label}</strong>
              </span>
              <span className="ar-near__cta">Open</span>
            </button>
          )}
          <div className="ar-move__row">
            <ARJoystick inputRef={joystickRef} />
            <button type="button" className="ar-btn ar-btn--ghost ar-move__respawn" data-ar-ui onClick={() => onRespawn?.()}>
              Reset view
            </button>
          </div>
        </div>
      )}

      {!panelOpen && (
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
                <button
                  type="button"
                  className="ar-btn ar-hud__scale"
                  data-ar-ui
                  onClick={onTogglePresetScale}
                  title="Switch between 1:1 Life-Size and Miniature"
                >
                  {scale >= 0.95 && scale <= 1.05 ? '1:1 Life-Size' : scale > 1 ? `${scale.toFixed(1)}×` : `1:${Math.round(1 / scale)} Mini`}
                </button>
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
                PLACE OFFICE ({scale >= 0.5 ? '1:1' : 'MINI'})
              </button>
            )}
            <button type="button" className="ar-btn ar-btn--round" data-ar-ui aria-label="Rotate right" onClick={() => onRotate(1)}>
              ⟳
            </button>
          </div>
          <div className="ar-hud__actions">
            {!placed && (
              <button type="button" className="ar-btn ar-btn--ghost" data-ar-ui onClick={onTogglePresetScale}>
                {scale >= 0.5 ? 'Switch to Miniature (1:13)' : 'Switch to 1:1 Life-Size'}
              </button>
            )}
            {placed && (
              <button type="button" className="ar-btn ar-btn--ghost ar-btn--wide" data-ar-ui onClick={onReset}>
                Reset placement
              </button>
            )}
          </div>
        </footer>
      )}
    </div>
  )
}
