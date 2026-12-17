import React, { useEffect, useRef, useState } from 'react';
import {
  Headphones,
  MessageSquare,
  Send,
  Sparkles,
  Users,
  Clock,
  ArrowRight,
  X,
} from 'lucide-react';
import { EMPLOYEES, RECEPTION_BRIEFING } from '../data/meetingData';

export default function Receptionist({
  pendingSyncCount = 0,
  onNavigateZone,
  onClose,
  onNotify,
}) {
  const [activeTab, setActiveTab] = useState('concierge');
  const [questionInput, setQuestionInput] = useState('');
  const [messages, setMessages] = useState([
    {
      id: 'msg-init',
      sender: 'pam',
      text: RECEPTION_BRIEFING.welcomeLine,
      time: 'Just now',
    },
  ]);
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  const generatePamReply = (promptText) => {
    const q = promptText.toLowerCase();
    const matchedQuick = RECEPTION_BRIEFING.quickQuestions.find(
      (item) =>
        item.prompt.toLowerCase() === q ||
        (q.includes('miss') && item.id === 'q-missed') ||
        (q.includes('wallace') && item.id === 'q-wallace') ||
        ((q.includes('who') || q.includes('online') || q.includes('team')) &&
          item.id === 'q-team') ||
        ((q.includes('next') || q.includes('calendar') || q.includes('schedule')) &&
          item.id === 'q-schedule')
    );

    if (matchedQuick) return matchedQuick.answer;

    if (q.includes('dwight')) {
      return 'Dwight is in Focus mode at Desk A1 auditing safety protocols and beet delivery SLAs.';
    }
    if (q.includes('jim')) {
      return 'Jim is In Sync at Desk A2 wrapping up the Lackawanna County paper & AI bundle.';
    }
    if (q.includes('memory') || q.includes('wall')) {
      return 'You can inspect all pinned Q4 decisions and branch milestones on the Memory Wall right behind the main bullpen.';
    }
    return `Got it, Michael! I logged "${promptText}" at Reception. You currently have ${pendingSyncCount} missed sync brief(s) ready in the RE:JOIN Zone, and David Wallace is waiting for Q4 retention numbers before 3:00 PM.`;
  };

  const handleAskPam = (promptText) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;

    const userMsg = {
      id: `user-${Date.now()}`,
      sender: 'michael',
      text: trimmed,
      time: 'Now',
    };
    const pamMsg = {
      id: `pam-${Date.now() + 1}`,
      sender: 'pam',
      text: generatePamReply(trimmed),
      time: 'Now',
    };

    setMessages((prev) => [...prev, userMsg, pamMsg]);
    setQuestionInput('');
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!questionInput.trim()) {
      onNotify?.('Type a question for Pam or pick a quick prompt below.', 'info');
      return;
    }
    handleAskPam(questionInput);
  };

  return (
    <section className="feature-panel glass-panel" aria-label="Reception Desk">
      <div className="feature-panel__header">
        <div className="feature-panel__title-group">
          <div className="feature-panel__icon feature-panel__icon--blue">
            <Headphones size={20} />
          </div>
          <div>
            <h2>Reception — {RECEPTION_BRIEFING.receptionistName}</h2>
            <p>{RECEPTION_BRIEFING.status}</p>
          </div>
        </div>
        <button
          type="button"
          className="icon-close-btn"
          onClick={onClose}
          aria-label="Close Reception Panel"
        >
          <X size={18} />
        </button>
      </div>

      {/* Quick Branch Snapshot */}
      <div className="stats-strip">
        {RECEPTION_BRIEFING.quickStats.map((stat) => (
          <div key={stat.label} className="stat-box">
            <span>{stat.label}</span>
            <strong>{stat.value}</strong>
          </div>
        ))}
      </div>

      {/* Sub-navigation Tabs */}
      <div className="subtabs">
        <button
          type="button"
          className={`subtab-btn ${activeTab === 'concierge' ? 'subtab-btn--active' : ''}`}
          onClick={() => setActiveTab('concierge')}
        >
          <MessageSquare size={14} />
          <span>Ask Pam AI</span>
        </button>
        <button
          type="button"
          className={`subtab-btn ${activeTab === 'visitors' ? 'subtab-btn--active' : ''}`}
          onClick={() => setActiveTab('visitors')}
        >
          <Clock size={14} />
          <span>Visitor Log</span>
        </button>
        <button
          type="button"
          className={`subtab-btn ${activeTab === 'staff' ? 'subtab-btn--active' : ''}`}
          onClick={() => setActiveTab('staff')}
        >
          <Users size={14} />
          <span>Branch Directory</span>
        </button>
      </div>

      <div className="panel-scroll-body">
        {activeTab === 'concierge' ? (
          <div className="concierge-layout">
            <div className="chat-thread">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`chat-bubble ${
                    msg.sender === 'michael'
                      ? 'chat-bubble--user'
                      : 'chat-bubble--assistant'
                  }`}
                >
                  <div className="chat-bubble__author">
                    {msg.sender === 'michael' ? 'Michael Scott' : 'Pam Beesly AI'}
                    <span>{msg.time}</span>
                  </div>
                  <p>{msg.text}</p>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            <div className="quick-prompts">
              {RECEPTION_BRIEFING.quickQuestions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="prompt-chip"
                  onClick={() => handleAskPam(item.prompt)}
                >
                  <Sparkles size={12} />
                  <span>{item.prompt}</span>
                </button>
              ))}
            </div>

            <form className="chat-input-bar" onSubmit={handleSubmit}>
              <input
                type="text"
                className="input-field"
                placeholder="Ask Pam about missed meetings, visitors, or colleagues..."
                value={questionInput}
                onChange={(e) => setQuestionInput(e.target.value)}
              />
              <button type="submit" className="btn-primary">
                <Send size={15} />
                <span>Ask</span>
              </button>
            </form>

            <div className="panel-cta-row">
              <span>Ready to catch up on missed syncs?</span>
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => onNavigateZone?.('rejoin-zone')}
              >
                <span>Go to RE:JOIN Zone</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        ) : null}

        {activeTab === 'visitors' ? (
          <div className="visitor-list">
            {RECEPTION_BRIEFING.visitorQueue.map((entry) => (
              <div key={entry.id} className="visitor-card">
                <div className="visitor-card__top">
                  <strong>{entry.visitor}</strong>
                  <span
                    className={`priority-pill ${
                      entry.priority === 'High' ? 'priority-pill--high' : ''
                    }`}
                  >
                    {entry.priority}
                  </span>
                </div>
                <p>{entry.purpose}</p>
                <span className="visitor-card__time">{entry.time}</span>
              </div>
            ))}
          </div>
        ) : null}

        {activeTab === 'staff' ? (
          <div className="staff-grid">
            {EMPLOYEES.map((emp) => (
              <div key={emp.id} className="staff-card">
                <div className="staff-card__top">
                  <div>
                    <strong>{emp.name}</strong>
                    <small>{emp.role}</small>
                  </div>
                  <span className={`status-badge status-badge--${emp.status.toLowerCase().replace(' ', '-')}`}>
                    {emp.status}
                  </span>
                </div>
                <p className="staff-card__note">{emp.note}</p>
                <span className="staff-card__zone">{emp.zone}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
