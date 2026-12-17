/**
 * ExperienceRoot.jsx — chooses between the two experiences without touching App.jsx:
 *
 *   Explore 3D Office   → <App/> (Member 4's shell, unchanged)          URL: /
 *   Enter AR Experience → <ARExperience/> (lazy-loaded WebXR chunk)      URL: /#ar
 *
 * A floating "ENTER AR EXPERIENCE" button is shown while App's landing screen is visible.
 * (Member 4 can instead render <ARLaunchButton onOpen={openAR} /> inside the landing CTA row.)
 */
import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import App from './App'
import './styles/ar.css'

const ARExperience = lazy(() => import('./components/ARExperience'))

const isARRoute = () => window.location.hash === '#ar'

export function ARLaunchButton({ onOpen, floating = false }) {
  return (
    <button type="button" className={`ar-launch ${floating ? 'ar-launch--floating' : ''}`} onClick={onOpen}>
      <span className="ar-launch__icon" aria-hidden="true">◈</span>
      <span className="ar-launch__text">
        <strong>ENTER AR EXPERIENCE</strong>
        <small>Place the office in your room · Android</small>
      </span>
    </button>
  )
}

/** True while App's landing screen is mounted (App.jsx stays untouched). */
function useLandingVisible() {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const check = () => setVisible(Boolean(document.querySelector('.landing-screen')))
    check()
    const observer = new MutationObserver(check)
    observer.observe(document.getElementById('root') || document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [])
  return visible
}

export default function ExperienceRoot() {
  const [mode, setMode] = useState(isARRoute() ? 'ar' : 'office')

  useEffect(() => {
    const onHash = () => setMode(isARRoute() ? 'ar' : 'office')
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const openAR = useCallback(() => {
    window.location.hash = 'ar'
  }, [])

  const openOffice = useCallback(() => {
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    setMode('office')
  }, [])

  const landingVisible = useLandingVisible()

  if (mode === 'ar') {
    return (
      <Suspense fallback={<div className="ar-loading">Loading AR experience…</div>}>
        <ARExperience onExploreOffice={openOffice} />
      </Suspense>
    )
  }

  return (
    <>
      <App />
      {landingVisible && <ARLaunchButton onOpen={openAR} floating />}
    </>
  )
}
