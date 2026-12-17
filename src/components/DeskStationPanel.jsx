import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Briefcase,
  Cpu,
  HeartHandshake,
  RotateCcw,
  Send,
  Users,
  X,
} from 'lucide-react';
import { MEETING } from '../data/meetingData';
import { askMeeting, chatWithColleague } from '../services/aiWorkerService';
import './DeskStationPanel.css';

const STATION_ROLE_MAP = {
  'project-manager-desk': 'maya',
  'hr-desk': 'ryan',
  'tech-desk': 'zara',
};

const STATION_CONFIG = {
  'project-manager-desk': {
    title: 'Project Manager Desk',
    persona: 'Maya · Project Manager',
    roomLabel: 'Manager Cabin',
    accent: '#7c3aed',
    border: 'rgba(124, 58, 237, 0.48)',
    Icon: Briefcase,
    greeting:
      "Hi! I'm Maya, tracking Q4 delivery priorities: Scranton is at $2.1M vs. our $2.4M target, 'The Dunder Deal' launches Jan 1, and Performance Reviews start at 2:00 PM.",
    highlights: [
      { label: 'Q4 Revenue Track', value: '$2.1M / $2.4M (-12%)' },
      { label: 'Approved Initiative', value: 'The Dunder Deal (Jan 1)' },
      { label: 'Client Appreciation', value: 'Dec 22 · $500 Budget' },
      { label: 'Next Milestone', value: '2:00 PM Reviews' },
    ],
    prompts: [
      {
        q: 'What are the top Q4 blockers?',
        a: 'Staples is offering a 15% bulk discount on the Lackawanna County contract ($340K/yr). Dwight is preparing a competitive analysis by Dec 18.',
      },
      {
        q: 'What is my next priority?',
        a: 'Coordinate top-20 client holiday cards by Dec 21 and update the official pricing sheet with The Dunder Deal terms by Dec 24.',
      },
    ],
  },
  'hr-desk': {
    title: 'HR Desk',
    persona: 'Ryan · HR Assistant',
    roomLabel: 'Main Workspace · NW Pod',
    accent: '#db2777',
    border: 'rgba(219, 39, 119, 0.48)',
    Icon: HeartHandshake,
    greeting:
      "Welcome to the HR Desk! I'm Ryan—I can help with onboarding checklists, holiday schedule policies, and employee support requests.",
    highlights: [
      { label: 'Holiday Event', value: 'Dec 22 · Party Committee' },
      { label: 'Onboarding Status', value: 'Badge DM-SCR-01 Active' },
      { label: 'Wellness & PTO', value: 'Year-End Requests Open' },
      { label: 'Policy Desk', value: 'Scranton Branch Handbook' },
    ],
    prompts: [
      {
        q: 'When is the holiday party?',
        a: 'The Dunder Mifflin Holiday Party is set for December 22nd, coordinated by Pam, Jim, and Angela.',
      },
      {
        q: 'How do I submit a PTO or HR request?',
        a: 'Submit year-end PTO notices at least 48 hours ahead, or flag workplace concerns directly here for branch HR review.',
      },
    ],
  },
  'tech-desk': {
    title: 'Tech Support Desk',
    persona: 'Zara · Technical Assistant',
    roomLabel: 'Main Workspace · NE Pod',
    accent: '#0284c7',
    border: 'rgba(2, 132, 199, 0.48)',
    Icon: Cpu,
    greeting:
      "Tech Support Desk online! I'm Zara—branch WiFi is nominal, and I logged the Lackawanna County ISP blip at 10:48 AM that triggered RE:JOIN recovery.",
    highlights: [
      { label: 'Branch WiFi', value: 'DunderMifflinPaper (Online)' },
      { label: 'ISP Incident', value: '10:48 AM Outage Resolved' },
      { label: 'Conference AV', value: 'Projector & HDMI Ready' },
      { label: 'Open Tickets', value: '0 Critical · 1 Low' },
    ],
    prompts: [
      {
        q: 'Why did Jim disconnect at 10:48 AM?',
        a: 'A brief Lackawanna County ISP drop disconnected his workstation at 10:48 AM. RE:JOIN captured every decision from 10:48 to 11:15 AM.',
      },
      {
        q: 'What is the branch WiFi network?',
        a: 'Connect to DunderMifflinPaper. Conference Room A projector & HDMI are verified ready for afternoon sessions.',
      },
    ],
  },
  'meeting-assistant-desk': {
    title: 'Meeting Assistant Desk',
    persona: 'Sam · Meeting Assistant',
    roomLabel: 'Conference Room B',
    accent: '#0f766e',
    border: 'rgba(20, 184, 166, 0.48)',
    Icon: Users,
    greeting:
      "Hi! I'm Sam, your Meeting Assistant for Conference Room B. Ask me about today's agenda, attendees, meeting ID MTG-DM-SCR-402, or RE:JOIN catch-ups.",
    highlights: [
      { label: 'Meeting ID', value: 'MTG-DM-SCR-402' },
      { label: 'Latest Session', value: 'Weekly Sales Strategy' },
      { label: 'Next Session', value: '2:00 PM Performance Reviews' },
      { label: 'Transcript Sync', value: '100% Indexed for RE:JOIN' },
    ],
    prompts: [
      {
        q: 'What is on the Conference Room schedule?',
        a: 'Weekly Sales Strategy wrapped at 11:15 AM. Next up: Performance Reviews at 2:00 PM in Michael’s Office and Holiday Planning at 4:30 PM.',
      },
      {
        q: 'Who attended the last meeting?',
        a: 'Michael Scott, Dwight Schrute, Jim Halpert, Pam Beesly, and Stanley Hudson attended Weekly Sales Strategy in Conference Room B.',
      },
    ],
  },
};

function generateColleagueReply(cfg, text) {
  const qLower = text.toLowerCase();
  if (qLower === '/error' || qLower.includes('simulate error')) {
    throw new Error('Colleague assistant temporarily unreachable. Please retry.');
  }
  const matched = cfg.prompts.find((p) =>
    p.q
      .toLowerCase()
      .split(/\s+/)
      .some((w) => w.length > 3 && qLower.includes(w))
  );
  if (matched) return matched.a;
  return `${cfg.persona} received: "${text}". Everything at ${cfg.title} (${cfg.roomLabel}) is logged and ready.`;
}

export default function DeskStationPanel({
  stationId,
  isOpen,
  onClose,
  interactionEvent = null,
}) {
  const [activeStationId, setActiveStationId] = useState(stationId);
  const [input, setInput] = useState('');
  const [messagesByStation, setMessagesByStation] = useState({});
  const [loadingByStation, setLoadingByStation] = useState({});
  const [errorByStation, setErrorByStation] = useState({});
  const [lastFailedQuery, setLastFailedQuery] = useState('');
  const chatEndRef = useRef(null);
  const timerRef = useRef(null);
  const conversationIdsRef = useRef({});

  useEffect(() => {
    if (stationId && STATION_CONFIG[stationId]) {
      setActiveStationId(stationId);
    }
  }, [stationId]);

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
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const currentId = STATION_CONFIG[activeStationId] ? activeStationId : stationId;
  const cfg = STATION_CONFIG[currentId];
  const currentMessages = messagesByStation[currentId];
  const isLoading = Boolean(loadingByStation[currentId]);
  const errorMsg = errorByStation[currentId] || '';

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [currentMessages, isLoading, currentId]);

  if (!isOpen || !cfg) return null;

  const Icon = cfg.Icon;
  const messages = currentMessages || [{ role: 'assistant', text: cfg.greeting }];

  const sendMessage = (rawText, { skipUserAppend = false } = {}) => {
    const trimmed = rawText.trim();
    if (!trimmed) {
      setErrorByStation((prev) => ({
        ...prev,
        [currentId]: 'Please enter a message before sending.',
      }));
      return;
    }
    if (trimmed.length > 300) {
      setErrorByStation((prev) => ({
        ...prev,
        [currentId]: 'Message is too long (maximum 300 characters).',
      }));
      return;
    }

    setErrorByStation((prev) => ({ ...prev, [currentId]: '' }));
    setLastFailedQuery('');

    if (!skipUserAppend) {
      setMessagesByStation((prev) => {
        const current = prev[currentId] || [{ role: 'assistant', text: cfg.greeting }];
        return {
          ...prev,
          [currentId]: [...current, { role: 'user', text: trimmed }],
        };
      });
    }

    setLoadingByStation((prev) => ({ ...prev, [currentId]: true }));

    const targetStationId = currentId;
    const role = STATION_ROLE_MAP[targetStationId];
    (async () => {
      try {
        let reply = generateColleagueReply(cfg, trimmed);
        let sourceLabel = 'Demo Fallback';

        if (role) {
          const aiResult = await chatWithColleague({
            role,
            message: trimmed,
            conversationId: conversationIdsRef.current[targetStationId],
            fallbackOnError: false,
          });
          if (aiResult.ok && aiResult.reply) {
            reply = aiResult.reply;
            sourceLabel = 'Live AI';
            if (aiResult.conversationId) {
              conversationIdsRef.current[targetStationId] = aiResult.conversationId;
            }
          }
        } else if (targetStationId === 'meeting-assistant-desk') {
          const samResult = await askMeeting({
            meetingId: MEETING.id,
            question: trimmed,
            fallbackOnError: false,
          });
          if (samResult.ok && samResult.answer) {
            reply = samResult.answer;
            sourceLabel = 'Live AI';
          }
        }

        setMessagesByStation((prev) => {
          const current = prev[targetStationId] || [{ role: 'assistant', text: cfg.greeting }];
          return {
            ...prev,
            [targetStationId]: [
              ...current,
              { role: 'assistant', text: `${reply}\n\n[${sourceLabel}]` },
            ],
          };
        });
      } catch (err) {
        setLastFailedQuery(trimmed);
        setErrorByStation((prev) => ({
          ...prev,
          [targetStationId]: err?.message || 'Unable to reach colleague assistant.',
        }));
      } finally {
        setLoadingByStation((prev) => ({ ...prev, [targetStationId]: false }));
      }
    })();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isLoading) return;
    const text = input;
    if (text.trim()) setInput('');
    sendMessage(text);
  };

  return (
    <div
      className="ds-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={cfg.title}
      data-panel-id={currentId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <section
        className="ds-panel"
        style={{
          '--ds-accent': cfg.accent,
          '--ds-border': cfg.border,
        }}
      >
        <header className="ds-header">
          <div className="ds-header__title-wrap">
            <div className="ds-header__icon">
              <Icon size={20} />
            </div>
            <div>
              <h2 className="ds-header__title">{cfg.title}</h2>
              <p className="ds-header__sub">
                {interactionEvent?.label && interactionEvent.label !== cfg.title
                  ? `${interactionEvent.label} · `
                  : ''}
                {cfg.persona} · {cfg.roomLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label={`Close ${cfg.title}`}
          >
            <X size={18} />
          </button>
        </header>

        <div className="ds-switcher" role="tablist" aria-label="AI Colleagues">
          {Object.entries(STATION_CONFIG).map(([id, item]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={currentId === id}
              className={`ds-switch-btn ${
                currentId === id ? 'ds-switch-btn--active' : ''
              }`}
              onClick={() => {
                setActiveStationId(id);
                setErrorByStation((prev) => ({ ...prev, [id]: '' }));
              }}
            >
              {item.persona.split(' · ')[0]}
            </button>
          ))}
        </div>

        <div className="ds-body">
          <div className="ds-highlights">
            {cfg.highlights.map((item) => (
              <div key={item.label} className="ds-highlight-card">
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
            ))}
          </div>

          <div className="ds-quick-row">
            {cfg.prompts.map((p) => (
              <button
                key={p.q}
                type="button"
                className="ds-quick-btn"
                disabled={isLoading}
                onClick={() => sendMessage(p.q)}
              >
                {p.q}
              </button>
            ))}
          </div>

          <div className="ds-chat-log" aria-live="polite">
            {messages.map((m, idx) => (
              <div key={idx} className={`ds-msg ds-msg--${m.role}`}>
                {m.text}
              </div>
            ))}
            {isLoading ? (
              <div className="ds-msg ds-msg--assistant ds-msg--loading" aria-label="Assistant is typing">
                <span className="ds-typing-dot" />
                <span className="ds-typing-dot" />
                <span className="ds-typing-dot" />
              </div>
            ) : null}
            <div ref={chatEndRef} />
          </div>

          {errorMsg ? (
            <div className="ds-error-bar" role="alert">
              <AlertCircle size={15} />
              <span>{errorMsg}</span>
              {lastFailedQuery ? (
                <button
                  type="button"
                  className="ds-retry-btn"
                  onClick={() => sendMessage(lastFailedQuery, { skipUserAppend: true })}
                >
                  <RotateCcw size={13} />
                  <span>Retry</span>
                </button>
              ) : null}
            </div>
          ) : null}

          <form className="ds-form" onSubmit={handleSubmit}>
            <input
              type="text"
              className="ds-input"
              placeholder={`Message ${cfg.persona.split(' · ')[0]}...`}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (errorMsg) setErrorByStation((prev) => ({ ...prev, [currentId]: '' }));
              }}
              disabled={isLoading}
              aria-label={`${cfg.title} message input`}
            />
            <button type="submit" className="btn-primary btn-sm" disabled={isLoading}>
              <Send size={14} />
              <span>{isLoading ? 'Sending...' : 'Send'}</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
