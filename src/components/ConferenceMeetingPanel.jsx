import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  Clock,
  Copy,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  RotateCcw,
  Send,
  Sparkles,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { EMPLOYEE_PROFILE, MEETING } from '../data/meetingData';
import { MISSED_SUMMARY, MISSED_TOPICS } from '../data/rejoinData';
import { TODAY } from '../services/receptionistService';
import { queryWorkersAI } from '../services/workersAiClient';
import './ConferenceMeetingPanel.css';

const MEETING_ID = 'MTG-DM-SCR-402';

function formatTimer(seconds) {
  const mins = String(Math.floor(seconds / 60)).padStart(2, '0');
  const secs = String(seconds % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export default function ConferenceMeetingPanel({
  isOpen,
  onClose,
  onSwitchPanel,
  interactionEvent = null,
}) {
  const [inLiveSession, setInLiveSession] = useState(false);
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [copiedId, setCopiedId] = useState(false);
  const [showRejoinOverlay, setShowRejoinOverlay] = useState(false);
  const [activeTab, setActiveTab] = useState('meeting'); // 'meeting' | 'sam-chat'

  // Sam · Meeting Assistant chat state (5th AI colleague interface)
  const [samInput, setSamInput] = useState('');
  const [samMessages, setSamMessages] = useState([
    {
      role: 'assistant',
      text: "Hi! I'm Sam, your Meeting Assistant in Conference Room B. Join meeting MTG-DM-SCR-402, toggle your mic/cam, or ask me for live meeting prep!",
    },
  ]);
  const [samLoading, setSamLoading] = useState(false);
  const [samError, setSamError] = useState('');
  const [samFailedQuery, setSamFailedQuery] = useState('');
  const samEndRef = useRef(null);
  const samTimerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !event.repeat) {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!inLiveSession) {
      setElapsedSec(0);
      return undefined;
    }
    const id = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [inLiveSession]);

  useEffect(() => {
    samEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [samMessages, samLoading]);

  useEffect(() => {
    return () => {
      if (samTimerRef.current) clearTimeout(samTimerRef.current);
    };
  }, []);

  if (!isOpen) return null;

  const handleToggleMeeting = () => {
    if (!inLiveSession) {
      setInLiveSession(true);
      setShowRejoinOverlay(true);
    } else {
      setInLiveSession(false);
      setShowRejoinOverlay(false);
    }
  };

  const handleCopyMeetingId = async () => {
    try {
      await navigator.clipboard?.writeText(MEETING_ID);
    } catch {
      // Clipboard API may be unavailable in restricted contexts; visual state still confirms
    }
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  };

  const participants = [
    ...(inLiveSession
      ? [
          {
            id: 'you',
            name: `${EMPLOYEE_PROFILE.name} (You)`,
            role: EMPLOYEE_PROFILE.role,
            color: '#9ab5a5',
            micOn: micEnabled,
            camOn: camEnabled,
            isSelf: true,
          },
        ]
      : []),
    ...MEETING.participants
      .filter((p) => p.id !== 'michael')
      .map((p, idx) => ({
        ...p,
        micOn: idx % 2 === 0,
        camOn: true,
        isSelf: false,
      })),
    {
      id: 'sam',
      name: 'Sam (AI Meeting Assistant)',
      role: 'Live Notes & RE:JOIN Sync',
      color: '#14b8a6',
      micOn: true,
      camOn: false,
      isSelf: false,
    },
  ];

  const sendSamMessage = (rawText, { skipUserAppend = false } = {}) => {
    const trimmed = rawText.trim();
    if (!trimmed) {
      setSamError('Please enter a message for Sam before sending.');
      return;
    }
    setSamError('');
    setSamFailedQuery('');
    const historySnapshot = samMessages;
    if (!skipUserAppend) {
      setSamMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    }
    setSamLoading(true);

    (async () => {
      try {
        const lower = trimmed.toLowerCase();
        if (lower === '/error' || lower.includes('simulate error')) {
          throw new Error('Sam (Meeting Assistant) could not reach the room log. Please retry.');
        }

        let reply = `Sam logged "${trimmed}" for Meeting ${MEETING_ID}. `;
        if (lower.includes('agenda') || lower.includes('schedule')) {
          reply =
            'Today in Conference Room B: Weekly Sales Strategy wrapped at 11:15 AM, Performance Reviews start at 2:00 PM, and Holiday Planning at 4:30 PM.';
        } else if (lower.includes('id') || lower.includes('join')) {
          reply = `You can join anytime using Meeting ID ${MEETING_ID}. Mic & camera controls are active in the Live Meeting tab.`;
        } else if (lower.includes('miss') || lower.includes('rejoin')) {
          reply =
            'The RE:JOIN Overlay summarizes what happened from 10:48–11:15 AM, including The Dunder Deal approval and your two follow-up tasks.';
        } else {
          reply += 'You can also open the RE:JOIN Overlay or full RE:JOIN Zone for transcript details.';
        }

        try {
          const aiResult = await queryWorkersAI({
            stationId: 'conference-room',
            query: trimmed,
            history: historySnapshot,
          });
          reply = aiResult.answer;
        } catch {
          // Fall back cleanly to local Sam response when live AI backend is offline
        }

        setSamMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
      } catch (err) {
        setSamFailedQuery(trimmed);
        setSamError(err?.message || 'Unable to contact Sam right now.');
      } finally {
        setSamLoading(false);
      }
    })();
  };

  const handleSamSubmit = (e) => {
    e.preventDefault();
    if (samLoading) return;
    const val = samInput;
    if (val.trim()) setSamInput('');
    sendSamMessage(val);
  };

  return (
    <div
      className="cm-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Conference Room Meeting Interface"
      data-panel-id="conference-room"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <section className="cm-panel">
        <header className="cm-header">
          <div className="cm-header__title-wrap">
            <div className="cm-header__icon">
              <Video size={20} />
            </div>
            <div>
              <h2 className="cm-header__title">Conference Room · Meeting Interface</h2>
              <p className="cm-header__sub">
                {interactionEvent?.label || 'Conference Room B'} ·{' '}
                {inLiveSession ? `In Call (${formatTimer(elapsedSec)})` : 'Standby Mode'}
              </p>
            </div>
          </div>

          <div className="cm-header__actions">
            <button
              type="button"
              className="cm-id-pill"
              onClick={handleCopyMeetingId}
              title="Copy Meeting ID"
            >
              <span>ID: {MEETING_ID}</span>
              {copiedId ? <Check size={13} /> : <Copy size={13} />}
            </button>
            <span className={`cm-room-pill ${inLiveSession ? 'cm-room-pill--live' : ''}`}>
              <Users size={13} />
              <span>{participants.length} Active</span>
            </span>
            <button
              type="button"
              className="icon-close-btn"
              onClick={onClose}
              aria-label="Close Conference Room Meeting Interface"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        <div className="cm-subnav" role="tablist" aria-label="Conference Room Views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'meeting'}
            className={`cm-subnav__btn ${activeTab === 'meeting' ? 'cm-subnav__btn--active' : ''}`}
            onClick={() => setActiveTab('meeting')}
          >
            <Video size={14} />
            <span>Live Meeting Room</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'sam-chat'}
            className={`cm-subnav__btn ${activeTab === 'sam-chat' ? 'cm-subnav__btn--active' : ''}`}
            onClick={() => setActiveTab('sam-chat')}
          >
            <MessageSquare size={14} />
            <span>Sam · Meeting Assistant</span>
          </button>
          <button
            type="button"
            className={`cm-subnav__btn cm-subnav__btn--rejoin ${
              showRejoinOverlay ? 'cm-subnav__btn--active' : ''
            }`}
            onClick={() => setShowRejoinOverlay((prev) => !prev)}
          >
            <Sparkles size={14} />
            <span>RE:JOIN Overlay</span>
          </button>
        </div>

        <div className="cm-stage">
          {/* In-Meeting RE:JOIN Catch-Up Overlay */}
          {showRejoinOverlay ? (
            <div className="cm-rejoin-overlay" role="region" aria-label="In-Meeting RE:JOIN Overlay">
              <div className="cm-rejoin-overlay__head">
                <div className="cm-rejoin-overlay__badge">
                  <Sparkles size={14} />
                  <span>RE:JOIN OVERLAY · CAUGHT YOU UP</span>
                </div>
                <button
                  type="button"
                  className="icon-close-btn"
                  onClick={() => setShowRejoinOverlay(false)}
                  aria-label="Dismiss RE:JOIN Overlay"
                >
                  <X size={16} />
                </button>
              </div>
              <p className="cm-rejoin-overlay__summary">{MISSED_SUMMARY.brief}</p>
              <div className="cm-rejoin-overlay__topics">
                {MISSED_TOPICS.map((t) => (
                  <div key={t.id} className="cm-rejoin-topic">
                    <strong>{t.tag}:</strong> <span>{t.title}</span>
                  </div>
                ))}
              </div>
              <div className="cm-rejoin-overlay__actions">
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => setShowRejoinOverlay(false)}
                >
                  Dismiss Overlay
                </button>
                {onSwitchPanel ? (
                  <button
                    type="button"
                    className="btn-primary btn-sm"
                    onClick={() => onSwitchPanel('rejoin-zone')}
                  >
                    Open Full RE:JOIN Zone
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {activeTab === 'meeting' ? (
            <div className="cm-body">
              <div className="cm-card">
                <h3 className="cm-card__title">Active Room Session</h3>
                <div className="cm-meeting-hero">
                  <h3>{MEETING.title}</h3>
                  <div className="cm-meeting-meta">
                    <span>
                      <Calendar size={13} /> {MEETING.date}
                    </span>
                    <span>
                      <Clock size={13} /> {MEETING.time} – {MEETING.endTime}
                    </span>
                    <span>
                      <MapPin size={13} /> {MEETING.location}
                    </span>
                  </div>
                </div>

                <div className="cm-av-preview">
                  <div className="cm-av-tile">
                    <span className="cm-av-tile__badge">
                      {inLiveSession ? 'LIVE' : 'PREVIEW'}
                    </span>
                    <strong>{EMPLOYEE_PROFILE.name}</strong>
                    <small>
                      Mic: {micEnabled ? 'On' : 'Muted'} · Cam: {camEnabled ? 'On' : 'Off'}
                    </small>
                  </div>
                  <div className="cm-av-tile cm-av-tile--room">
                    <span className="cm-av-tile__badge">ID {MEETING_ID}</span>
                    <strong>Conference Room B</strong>
                    <small>Local simulated A/V stage (ready for LiveKit/Jitsi)</small>
                  </div>
                </div>

                <h3 className="cm-card__title">Today&apos;s Conference Schedule</h3>
                <div className="cm-schedule-list">
                  {TODAY.meetings.map((item) => (
                    <div key={`${item.time}-${item.title}`} className="cm-schedule-item">
                      <div>
                        <strong>{item.title}</strong>
                        <span>
                          {item.time} · {item.room}
                        </span>
                      </div>
                      <span className={`cm-status-tag cm-status-tag--${item.status}`}>
                        {item.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="cm-card">
                <h3 className="cm-card__title">Participant List ({participants.length})</h3>
                <div className="cm-participant-list" aria-label="Meeting Participants">
                  {participants.map((p) => (
                    <div
                      key={p.id}
                      className={`cm-participant-row ${
                        p.isSelf ? 'cm-participant-row--self' : ''
                      }`}
                    >
                      <span
                        className="cm-attendee__dot"
                        style={{ backgroundColor: p.color }}
                      />
                      <div className="cm-participant-row__info">
                        <strong>{p.name}</strong>
                        <small>{p.role}</small>
                      </div>
                      <div className="cm-participant-row__media">
                        <span title={p.micOn ? 'Mic On' : 'Mic Muted'}>
                          {p.micOn ? <Mic size={13} /> : <MicOff size={13} />}
                        </span>
                        <span title={p.camOn ? 'Camera On' : 'Camera Off'}>
                          {p.camOn ? <Video size={13} /> : <VideoOff size={13} />}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="cm-sam-chat">
              <div className="cm-sam-quick">
                {[
                  'What is on the Conference Room schedule?',
                  'Who attended the last meeting?',
                  'What did I miss?',
                ].map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="cm-sam-chip"
                    disabled={samLoading}
                    onClick={() => sendSamMessage(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>

              <div className="cm-sam-log" aria-live="polite">
                {samMessages.map((m, idx) => (
                  <div key={idx} className={`cm-sam-msg cm-sam-msg--${m.role}`}>
                    {m.text}
                  </div>
                ))}
                {samLoading ? (
                  <div className="cm-sam-msg cm-sam-msg--assistant cm-sam-msg--loading">
                    <span className="cm-typing-dot" />
                    <span className="cm-typing-dot" />
                    <span className="cm-typing-dot" />
                  </div>
                ) : null}
                <div ref={samEndRef} />
              </div>

              {samError ? (
                <div className="cm-sam-error" role="alert">
                  <AlertCircle size={15} />
                  <span>{samError}</span>
                  {samFailedQuery ? (
                    <button
                      type="button"
                      className="cm-sam-retry"
                      onClick={() => sendSamMessage(samFailedQuery, { skipUserAppend: true })}
                    >
                      <RotateCcw size={13} />
                      <span>Retry</span>
                    </button>
                  ) : null}
                </div>
              ) : null}

              <form className="cm-note-form" onSubmit={handleSamSubmit}>
                <input
                  type="text"
                  className="cm-note-input"
                  placeholder="Ask Sam (Meeting Assistant) about agenda, ID, or attendees..."
                  value={samInput}
                  onChange={(e) => {
                    setSamInput(e.target.value);
                    if (samError) setSamError('');
                  }}
                  disabled={samLoading}
                  aria-label="Message Sam Meeting Assistant"
                />
                <button type="submit" className="btn-primary btn-sm" disabled={samLoading}>
                  <Send size={14} />
                  <span>{samLoading ? 'Sending...' : 'Send'}</span>
                </button>
              </form>
            </div>
          )}
        </div>

        <footer className="cm-footer">
          <div className="cm-controls-bar">
            <button
              type="button"
              className={`btn-primary btn-sm ${inLiveSession ? 'btn-leave' : ''}`}
              onClick={handleToggleMeeting}
            >
              {inLiveSession ? <PhoneOff size={15} /> : <Video size={15} />}
              <span>{inLiveSession ? 'Leave Meeting' : 'Join Meeting'}</span>
            </button>

            <button
              type="button"
              className={`btn-secondary btn-sm ${!micEnabled ? 'btn-media-off' : ''}`}
              onClick={() => setMicEnabled((prev) => !prev)}
              aria-pressed={!micEnabled}
            >
              {micEnabled ? <Mic size={15} /> : <MicOff size={15} />}
              <span>{micEnabled ? 'Mic On' : 'Mic Muted'}</span>
            </button>

            <button
              type="button"
              className={`btn-secondary btn-sm ${!camEnabled ? 'btn-media-off' : ''}`}
              onClick={() => setCamEnabled((prev) => !prev)}
              aria-pressed={!camEnabled}
            >
              {camEnabled ? <Video size={15} /> : <VideoOff size={15} />}
              <span>{camEnabled ? 'Cam On' : 'Cam Off'}</span>
            </button>
          </div>

          <div className="cm-footer__links">
            {onSwitchPanel ? (
              <>
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => onSwitchPanel('rejoin-zone')}
                >
                  Open RE:JOIN Catch-Up
                </button>
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => onSwitchPanel('memory-wall')}
                >
                  Open Memory Wall
                </button>
              </>
            ) : null}
          </div>
        </footer>
      </section>
    </div>
  );
}
