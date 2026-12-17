import React from 'react';
import {
  MapPin,
  Radio,
  Keyboard,
  MousePointerClick,
  Compass,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { EMPLOYEE_PROFILE, OFFICE_ZONES } from '../data/meetingData';
import { resolveInteractionId } from '../scenes/Office';

export default function HUD({
  employee = EMPLOYEE_PROFILE,
  activeZone = 'office',
  nearbyZone = null,
  currentRoom = 'Reception',
  playerPosition = [-10.5, 0, 8.4],
  onOpenZone,
}) {
  const currentZoneInfo =
    OFFICE_ZONES[resolveInteractionId(activeZone)] || OFFICE_ZONES.office;
  const nearbyZoneInfo = nearbyZone
    ? OFFICE_ZONES[resolveInteractionId(nearbyZone)]
    : null;

  return (
    <div className="hud-layer" aria-label="Employee Heads-Up Display">
      {/* Top-Left Employee Identity Card */}
      <aside className="hud-card glass-panel">
        <div className="hud-card__header">
          <div className="hud-avatar">
            <span>MS</span>
            <span className="hud-avatar__pulse" />
          </div>
          <div className="hud-identity">
            <div className="hud-identity__name">{employee.name}</div>
            <div className="hud-identity__role">{employee.role}</div>
          </div>
          <div className="hud-status-pill">
            <Radio size={12} />
            <span>{employee.status}</span>
          </div>
        </div>

        <div className="hud-meta-grid">
          <div className="hud-meta-item">
            <MapPin size={13} />
            <span>
              <strong>Location:</strong> {employee.location} · {currentRoom}
            </span>
          </div>
          <div className="hud-meta-item">
            <Compass size={13} />
            <span>
              <strong>Focus:</strong> {currentZoneInfo.label}
            </span>
          </div>
          <div className="hud-meta-item">
            <UserCheck size={13} />
            <span>
              <strong>Coords:</strong> X {playerPosition[0].toFixed(1)} · Z{' '}
              {playerPosition[2].toFixed(1)}
            </span>
          </div>
        </div>
      </aside>

      {/* Bottom-Center Contextual Proximity / Interaction Prompt */}
      {nearbyZoneInfo ? (
        <div className="hud-proximity glass-panel">
          <div className="hud-proximity__info">
            <Sparkles size={16} className="hud-proximity__icon" />
            <div>
              <strong>Near {nearbyZoneInfo.label}</strong>
              <p>{nearbyZoneInfo.description}</p>
            </div>
          </div>
          <button
            type="button"
            className="btn-primary btn-sm"
            onClick={() => onOpenZone?.(nearbyZoneInfo.id)}
          >
            Open (E)
          </button>
        </div>
      ) : null}

      {/* Bottom-Left Controls & Interaction Hints */}
      <aside className="hud-controls glass-panel">
        <div className="hud-controls__title">
          <Keyboard size={14} />
          <span>Branch Controls & Hints</span>
        </div>
        <div className="hud-controls__list">
          <div className="hud-control-row">
            <kbd>WASD</kbd> / <kbd>Arrows</kbd> · <kbd>Shift</kbd>
            <span>Walk / sprint</span>
          </div>
          <div className="hud-control-row">
            <MousePointerClick size={13} />
            <span>Drag or <kbd>Q</kbd>/<kbd>R</kbd> orbit · Wheel zoom</span>
          </div>
          <div className="hud-control-row">
            <kbd>E</kbd> / <kbd>Esc</kbd>
            <span>Interact nearby / Close panel</span>
          </div>
        </div>
      </aside>
    </div>
  );
}
