import React from 'react';
import {
  Building2,
  Brain,
  Headphones,
  Sparkles,
  Video,
  HelpCircle,
  LogOut,
} from 'lucide-react';

export default function Navigation({
  activeZone = 'office',
  activePanel = null,
  showHelp = false,
  pendingSyncCount = 0,
  onNavigateZone,
  onToggleHelp,
  onExit,
}) {
  const navItems = [
    {
      id: 'office',
      label: 'Office',
      icon: Building2,
      isActive: activeZone === 'office' && !activePanel && !showHelp,
      onClick: () => onNavigateZone?.('office'),
    },
    {
      id: 'memory-wall',
      label: 'Memory Wall',
      icon: Brain,
      isActive: activePanel === 'memory-wall' || activeZone === 'memory-wall',
      onClick: () => onNavigateZone?.('memory-wall'),
    },
    {
      id: 'receptionist-desk',
      label: 'Reception',
      icon: Headphones,
      isActive:
        activePanel === 'receptionist-desk' || activeZone === 'receptionist-desk',
      onClick: () => onNavigateZone?.('receptionist-desk'),
    },
    {
      id: 'conference-room',
      label: 'Conference',
      icon: Video,
      isActive:
        activePanel === 'conference-room' || activeZone === 'conference-room',
      onClick: () => onNavigateZone?.('conference-room'),
    },
    {
      id: 'rejoin-zone',
      label: 'RE:JOIN Zone',
      icon: Sparkles,
      badge: pendingSyncCount > 0 ? pendingSyncCount : null,
      isActive: activePanel === 'rejoin-zone' || activeZone === 'rejoin-zone',
      onClick: () => onNavigateZone?.('rejoin-zone'),
    },
  ];

  return (
    <header className="top-nav glass-panel">
      <div
        className="top-nav__brand"
        onClick={() => onNavigateZone?.('office')}
        role="button"
        tabIndex={0}
        aria-label="RE:JOIN AI — Office Overview"
      >
        <div className="top-nav__logo">
          <Sparkles size={16} />
        </div>
        <div className="top-nav__brand-text">
          <span className="top-nav__title">RE:JOIN AI</span>
          <span className="top-nav__sub">THE DUNDER MIFFLINVERSE</span>
        </div>
      </div>

      <nav className="top-nav__links" aria-label="Virtual Office Navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-btn ${item.isActive ? 'nav-btn--active' : ''}`}
              onClick={item.onClick}
            >
              <Icon size={15} />
              <span>{item.label}</span>
              {item.badge ? <span className="nav-btn__badge">{item.badge}</span> : null}
            </button>
          );
        })}
      </nav>

      <div className="top-nav__actions">
        <button
          type="button"
          className={`nav-btn nav-btn--ghost ${showHelp ? 'nav-btn--active' : ''}`}
          onClick={onToggleHelp}
          title="Help & Controls"
        >
          <HelpCircle size={15} />
          <span>Help</span>
        </button>

        <button
          type="button"
          className="nav-btn nav-btn--exit"
          onClick={onExit}
          title="Return to Lobby"
        >
          <LogOut size={15} />
          <span>Exit</span>
        </button>
      </div>
    </header>
  );
}
