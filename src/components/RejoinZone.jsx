import React, { useState } from 'react';
import {
  Sparkles,
  CheckCircle2,
  Circle,
  Clock,
  Users,
  Pin,
  Zap,
  MessageSquareQuote,
  X,
} from 'lucide-react';

export default function RejoinZone({
  meetings = [],
  caughtUpIds = [],
  onMarkCaughtUp,
  onToggleActionItem,
  onPinBriefToMemory,
  onClose,
  onNotify,
}) {
  const [selectedId, setSelectedId] = useState(meetings[0]?.id || null);
  const [isSynthesizing, setIsSynthesizing] = useState(false);

  const selectedMeeting =
    meetings.find((m) => m.id === selectedId) || meetings[0] || null;
  const isCaughtUp = selectedMeeting
    ? caughtUpIds.includes(selectedMeeting.id)
    : false;

  const handleInstantRejoin = () => {
    if (!selectedMeeting) return;
    setIsSynthesizing(true);
    setTimeout(() => {
      setIsSynthesizing(false);
      onMarkCaughtUp?.(selectedMeeting.id);
      onNotify?.(
        `Caught up on "${selectedMeeting.title}". You're ready to rejoin live!`,
        'success'
      );
    }, 550);
  };

  const handlePinSummary = () => {
    if (!selectedMeeting) return;
    onPinBriefToMemory?.(selectedMeeting);
  };

  return (
    <section
      className="feature-panel feature-panel--wide glass-panel"
      aria-label="RE:JOIN AI Zone"
    >
      <div className="feature-panel__header">
        <div className="feature-panel__title-group">
          <div className="feature-panel__icon feature-panel__icon--indigo">
            <Sparkles size={20} />
          </div>
          <div>
            <h2>RE:JOIN AI Zone</h2>
            <p>Instant 30-second meeting catch-ups, decisions &amp; re-entry briefs</p>
          </div>
        </div>
        <button
          type="button"
          className="icon-close-btn"
          onClick={onClose}
          aria-label="Close RE:JOIN Zone"
        >
          <X size={18} />
        </button>
      </div>

      {!selectedMeeting ? (
        <div className="empty-state">
          <CheckCircle2 size={30} />
          <h3>All caught up!</h3>
          <p>No missed meetings require a RE:JOIN brief right now.</p>
        </div>
      ) : (
        <div className="rejoin-layout">
          {/* Left Meeting List */}
          <aside className="rejoin-sidebar">
            <div className="rejoin-sidebar__label">
              Missed &amp; Recent Syncs ({meetings.length})
            </div>
            <div className="rejoin-list">
              {meetings.map((mtg) => {
                const done = caughtUpIds.includes(mtg.id);
                return (
                  <button
                    key={mtg.id}
                    type="button"
                    className={`rejoin-item ${
                      selectedMeeting.id === mtg.id ? 'rejoin-item--active' : ''
                    }`}
                    onClick={() => setSelectedId(mtg.id)}
                  >
                    <div className="rejoin-item__top">
                      <span
                        className={`urgency-tag ${
                          done ? 'urgency-tag--done' : ''
                        }`}
                      >
                        {done ? 'Caught Up' : mtg.urgency}
                      </span>
                      <span className="rejoin-item__time">{mtg.missedDuration}</span>
                    </div>
                    <strong>{mtg.title}</strong>
                    <small>
                      {mtg.room} · {mtg.timeRange}
                    </small>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right AI Catch-Up Detail */}
          <div className="rejoin-detail panel-scroll-body">
            <div className="rejoin-detail__header">
              <div>
                <h3>{selectedMeeting.title}</h3>
                <div className="rejoin-detail__meta">
                  <span>
                    <Clock size={13} /> {selectedMeeting.timeRange}
                  </span>
                  <span>
                    <Users size={13} /> {selectedMeeting.attendees.join(', ')}
                  </span>
                </div>
              </div>

              <div className="rejoin-detail__actions">
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={handlePinSummary}
                >
                  <Pin size={14} />
                  <span>Pin to Memory Wall</span>
                </button>
                <button
                  type="button"
                  className={`btn-primary btn-sm ${isCaughtUp ? 'btn-success' : ''}`}
                  onClick={handleInstantRejoin}
                  disabled={isSynthesizing}
                >
                  <Zap size={14} />
                  <span>
                    {isSynthesizing
                      ? 'Synthesizing...'
                      : isCaughtUp
                      ? 'Caught Up ✓'
                      : 'Complete Catch-Up'}
                  </span>
                </button>
              </div>
            </div>

            <div className="ai-brief-card">
              <div className="ai-brief-card__label">
                <Sparkles size={14} />
                <span>30-Second AI Catch-Up Summary</span>
              </div>
              <p>{selectedMeeting.aiSummary}</p>
            </div>

            <div className="rejoin-columns">
              <div className="rejoin-box">
                <h4>Key Decisions Made</h4>
                <ul className="decision-list">
                  {selectedMeeting.keyDecisions.map((decision, idx) => (
                    <li key={idx}>
                      <CheckCircle2 size={14} />
                      <span>{decision}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rejoin-box">
                <h4>Your Action Items</h4>
                <div className="action-list">
                  {selectedMeeting.actionItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`action-row ${item.done ? 'action-row--done' : ''}`}
                      onClick={() => onToggleActionItem?.(selectedMeeting.id, item.id)}
                    >
                      {item.done ? (
                        <CheckCircle2 size={16} className="action-row__check" />
                      ) : (
                        <Circle size={16} />
                      )}
                      <div>
                        <span>{item.task}</span>
                        <small>Owner: {item.owner}</small>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="rejoin-box">
              <h4>
                <MessageSquareQuote size={14} /> Transcript Highlights
              </h4>
              <div className="transcript-list">
                {selectedMeeting.transcriptSnippets.map((line, idx) => (
                  <div key={idx} className="transcript-line">
                    <span className="transcript-line__time">{line.time}</span>
                    <strong>{line.speaker}:</strong>
                    <span>“{line.line}”</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
