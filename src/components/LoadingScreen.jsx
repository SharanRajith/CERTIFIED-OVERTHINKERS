import React, { useEffect, useState } from 'react';
import { Sparkles, Building2, CheckCircle2 } from 'lucide-react';

const LOADING_STAGES = [
  { threshold: 20, label: 'Initializing Scranton Virtual Branch...' },
  { threshold: 48, label: 'Calibrating 3D Office & Spatial Lighting...' },
  { threshold: 75, label: 'Syncing Pam AI Concierge & Memory Wall...' },
  { threshold: 95, label: 'Loading RE:JOIN AI Meeting Briefs...' },
  { threshold: 100, label: 'Branch Ready — Welcome, Michael Scott.' },
];

export default function LoadingScreen({
  isVisible = true,
  onComplete,
  durationMs = 1500,
}) {
  const [progress, setProgress] = useState(0);
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    if (!isVisible) return undefined;

    setProgress(0);
    setIsDone(false);

    const startTime = performance.now();
    let frameId;
    let doneTimer;

    const tick = (now) => {
      const elapsed = now - startTime;
      const ratio = Math.min(elapsed / durationMs, 1);
      // Ease-out curve for crisp, natural progress feel
      const eased = 1 - Math.pow(1 - ratio, 2.2);
      const nextProgress = Math.round(eased * 100);
      setProgress(nextProgress);

      if (ratio < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        setIsDone(true);
        doneTimer = setTimeout(() => {
          onComplete?.();
        }, 320);
      }
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(doneTimer);
    };
  }, [isVisible, durationMs, onComplete]);

  if (!isVisible) return null;

  const activeStage =
    LOADING_STAGES.find((stage) => progress <= stage.threshold) ||
    LOADING_STAGES[LOADING_STAGES.length - 1];

  return (
    <div
      className={`loading-screen ${isDone ? 'loading-screen--fade' : ''}`}
      role="status"
      aria-live="polite"
    >
      <div className="loading-screen__backdrop" />
      <div className="loading-screen__card glass-card">
        <div className="loading-screen__emblem">
          <div className="loading-screen__ring" />
          <div className="loading-screen__ring loading-screen__ring--outer" />
          <Building2 size={28} className="loading-screen__icon" />
        </div>

        <div className="loading-screen__badge">
          <Sparkles size={13} />
          <span>SCRANTON VIRTUAL BRANCH</span>
        </div>

        <h1 className="loading-screen__title">RE:JOIN AI</h1>
        <p className="loading-screen__subtitle">THE DUNDER MIFFLINVERSE</p>

        <div className="loading-screen__progress-wrap">
          <div className="loading-screen__progress-track">
            <div
              className="loading-screen__progress-bar"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="loading-screen__meta">
            <span className="loading-screen__stage">
              {isDone ? (
                <span className="loading-screen__ready">
                  <CheckCircle2 size={14} /> {activeStage.label}
                </span>
              ) : (
                activeStage.label
              )}
            </span>
            <span className="loading-screen__percent">{progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
