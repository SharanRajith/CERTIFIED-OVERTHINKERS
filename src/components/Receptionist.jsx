/**
 * Receptionist.jsx — RE:JOIN AI · Dunder Mifflinverse
 *
 * Prop contract (Member 4):
 *   isOpen      {boolean}   — show/hide the panel
 *   onClose     {function}  — called on close / Escape / backdrop click
 *   onNavigate  {function}  — optional: called with roomId when user follows a nav link
 */
import { useState, useEffect, useRef, useCallback } from "react";
import { processQuery } from "../services/receptionistService.js";
import { askReceptionist } from "../services/aiWorkerService.js";
import "./Receptionist.css";

function nowHHMM() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

const QUICK_QUESTIONS = [
  { text: "Where is the conference room?",         icon: "🏢" },
  { text: "Who is attending the current meeting?",  icon: "👥" },
  { text: "What meetings are happening today?",     icon: "📅" },
  { text: "Where can I find Michael?",              icon: "👔" },
  { text: "What is the RE:JOIN Zone?",              icon: "🔁" },
];

/* ─── Animated holographic avatar ───────────────────── */
function AssistantAvatar() {
  return (
    <div className="rc-avatar" aria-hidden="true">
      <div className="rc-avatar__ring rc-avatar__ring--1" />
      <div className="rc-avatar__ring rc-avatar__ring--2" />
      <div className="rc-avatar__ring rc-avatar__ring--3" />
      <div className="rc-avatar__core">
        <span className="rc-avatar__glyph">◈</span>
      </div>
    </div>
  );
}

/* ─── Welcome screen ─────────────────────────────────── */
function WelcomeScreen({ onSelect }) {
  return (
    <div className="rc-welcome">
      <AssistantAvatar />
      <h3 className="rc-welcome__title">Hello! Welcome to Dunder Mifflin.</h3>
      <p className="rc-welcome__sub">
        I'm your virtual office assistant. I can help you find rooms and people,
        check the meeting schedule, or answer general office questions.
      </p>
      <p className="rc-welcome__prompt">What can I help you with today?</p>
      <div className="rc-welcome__qs">
        {QUICK_QUESTIONS.map((q) => (
          <button
            key={q.text}
            className="rc-welcome__q"
            type="button"
            onClick={() => onSelect(q.text)}
          >
            <span className="rc-welcome__q-icon" aria-hidden="true">{q.icon}</span>
            {q.text}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ─── Message bubble ─────────────────────────────────── */
function Message({ msg, onNavigate }) {
  const isUser = msg.role === "user";
  return (
    <div className={`rc-msg rc-msg--${msg.role}`}>
      {!isUser && (
        <div className="rc-msg__avatar" aria-hidden="true">AI</div>
      )}
      <div className="rc-bubble">
        <p className="rc-bubble__text">{msg.text}</p>
        {msg.navigateTo && (
          <div className="rc-nav-row">
            {onNavigate ? (
              <button
                className="rc-nav-btn"
                type="button"
                onClick={() => onNavigate(msg.navigateTo)}
              >
                ◉ Take me there
              </button>
            ) : (
              <span className="rc-nav-hint">◉ Navigation available when integrated</span>
            )}
          </div>
        )}
        <span className="rc-bubble__time">{msg.time}</span>
      </div>
      {isUser && (
        <div className="rc-msg__avatar rc-msg__avatar--user" aria-hidden="true">YOU</div>
      )}
    </div>
  );
}

/* ─── Typing indicator ───────────────────────────────── */
function TypingBubble() {
  return (
    <div className="rc-msg rc-msg--assistant">
      <div className="rc-msg__avatar" aria-hidden="true">AI</div>
      <div className="rc-bubble rc-bubble--typing" aria-label="AI is typing">
        <span className="rc-dot" />
        <span className="rc-dot" />
        <span className="rc-dot" />
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   Main Receptionist component
   ═══════════════════════════════════════════════════════ */
export default function Receptionist({ isOpen, onClose, onNavigate }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput]       = useState("");
  const [typing, setTyping]     = useState(false);
  const [inChat, setInChat]     = useState(false);
  const [error, setError]       = useState("");
  const [lastQuery, setLastQuery] = useState("");
  const bottomRef               = useRef(null);
  const inputRef                = useRef(null);
  const conversationIdRef       = useRef(null);

  /* Reset to welcome on every open */
  useEffect(() => {
    if (isOpen) {
      setMessages([]);
      setInput("");
      setTyping(false);
      setInChat(false);
      setError("");
      setLastQuery("");
      conversationIdRef.current = null;
    }
  }, [isOpen]);

  /* Escape to close */
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, onClose]);

  /* Auto-scroll to bottom */
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typing]);

  /* Focus input when entering chat */
  useEffect(() => {
    if (inChat) inputRef.current?.focus();
  }, [inChat]);

  const send = useCallback(async (query, { skipUser = false } = {}) => {
    const q = query.trim();
    if (!q) {
      setError("Please enter a question before sending.");
      return;
    }
    setError("");
    setLastQuery("");
    setInChat(true);
    if (!skipUser) {
      setInput("");
      setMessages((prev) => [
        ...prev,
        { id: Date.now(), role: "user", text: q, time: nowHHMM() },
      ]);
    }
    setTyping(true);
    try {
      if (q.toLowerCase() === "/error" || q.toLowerCase().includes("simulate error")) {
        throw new Error("Reception assistant temporarily unreachable. Please retry.");
      }
      const aiResult = await askReceptionist(q, {
        conversationId: conversationIdRef.current,
      });
      if (aiResult.conversationId) {
        conversationIdRef.current = aiResult.conversationId;
      }
      const answer = aiResult.answer || processQuery(q).answer;
      const sourceTag = aiResult.source === "live" ? "Live AI" : "Demo Fallback";
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: "assistant",
          text: answer,
          navigateTo: aiResult.navigateTo ?? null,
          time: `${nowHHMM()} · ${sourceTag}`,
        },
      ]);
    } catch (err) {
      setLastQuery(q);
      setError(err?.message || "Something went wrong fetching Reception response.");
    } finally {
      setTyping(false);
    }
  }, []);

  const handleSubmit = useCallback(
    (e) => { e.preventDefault(); send(input); },
    [input, send]
  );

  const handleReset = useCallback(() => {
    setMessages([]);
    setInput("");
    setTyping(false);
    setInChat(false);
    setError("");
    setLastQuery("");
    conversationIdRef.current = null;
  }, []);

  if (!isOpen) return null;

  return (
    <div
      className="rc-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="AI Office Receptionist"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="rc-panel">

        {/* ── Header ── */}
        <header className="rc-header">
          <div className="rc-header__icon" aria-hidden="true">
            <span className="rc-header__icon-inner">◈</span>
          </div>
          <div className="rc-header__info">
            <h2 className="rc-header__title">AI Office Receptionist</h2>
            <span className="rc-header__status">
              <span className="rc-status-dot" aria-hidden="true" />
              Pam Beesly · Virtual Assistant
            </span>
          </div>
          {inChat && (
            <button
              className="rc-header__reset"
              type="button"
              onClick={handleReset}
              aria-label="Return to welcome screen"
              title="Start over"
            >
              ↺
            </button>
          )}
          <button
            className="rc-close"
            onClick={onClose}
            type="button"
            aria-label="Close receptionist"
          >
            ✕
          </button>
        </header>

        {/* ── Welcome or chat ── */}
        {!inChat ? (
          <WelcomeScreen onSelect={send} />
        ) : (
          <>
            <div
              className="rc-messages"
              role="log"
              aria-live="polite"
              aria-label="Conversation"
            >
              {messages.map((msg) => (
                <Message key={msg.id} msg={msg} onNavigate={onNavigate} />
              ))}
              {typing && <TypingBubble />}
              <div ref={bottomRef} />
            </div>

            <div className="rc-suggestions" role="list" aria-label="Quick questions">
              {QUICK_QUESTIONS.map((q) => (
                <button
                  key={q.text}
                  className="rc-chip"
                  type="button"
                  role="listitem"
                  onClick={() => send(q.text)}
                >
                  {q.icon} {q.text}
                </button>
              ))}
            </div>

            {error && (
              <div
                role="alert"
                style={{
                  margin: "0 18px 8px",
                  padding: "8px 12px",
                  borderRadius: "8px",
                  background: "rgba(239, 68, 68, 0.16)",
                  border: "1px solid rgba(248, 113, 113, 0.45)",
                  color: "#fecaca",
                  fontSize: "12.5px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "10px",
                }}
              >
                <span>{error}</span>
                {lastQuery && (
                  <button
                    type="button"
                    onClick={() => send(lastQuery, { skipUser: true })}
                    style={{
                      padding: "4px 10px",
                      borderRadius: "6px",
                      border: "1px solid rgba(248, 113, 113, 0.5)",
                      background: "rgba(239, 68, 68, 0.25)",
                      color: "#fff",
                      fontSize: "11.5px",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Retry
                  </button>
                )}
              </div>
            )}

            <form className="rc-input-row" onSubmit={handleSubmit}>
              <input
                ref={inputRef}
                className="rc-input"
                type="text"
                placeholder="Ask about rooms, people, meetings…"
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (error) setError("");
                }}
                disabled={typing}
                aria-label="Message input"
                autoComplete="off"
                maxLength={300}
              />
              <button
                className="rc-send"
                type="submit"
                disabled={typing}
                aria-label="Send message"
              >
                ➤
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
