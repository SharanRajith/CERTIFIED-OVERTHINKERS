/**
 * RejoinZone.jsx — RE:JOIN AI · AI Meeting Intelligence Dashboard
 *
 * Prop contract (Desktop & AR):
 *   isOpen    {boolean}             — show/hide the dashboard
 *   onClose   {function}            — called on close / Escape / backdrop click
 *   onReturn  {function}            — optional: called when user clicks "Rejoin Workspace"
 *   variant   {'desktop' | 'ar'}    — adapts sizing & positioning for WebXR mobile AR
 */
import { useState, useEffect, useRef, useCallback } from "react";
import {
  Sparkles,
  X,
  Calendar,
  Clock,
  CheckCircle2,
  CircleDot,
  AlertTriangle,
  ListChecks,
  GitCommitHorizontal,
  MessageSquare,
  Send,
  FileText,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Lock,
  UserCheck,
} from "lucide-react";
import { MEETING, PARTICIPANT_MAP } from "../data/meetingData.js";
import {
  MISSED_EVENTS,
  JIM_TASKS,
  JIM_SCENARIO,
  MISSED_SUMMARY,
  MISSED_TOPICS,
  MISSED_TRANSCRIPT,
  askAI,
  SUGGESTED_QUESTIONS,
} from "../data/rejoinData.js";
import { queryWorkersAI } from "../services/workersAiClient.js";
import "./RejoinZone.css";

const STATUS_LABEL = {
  pending: "Pending",
  "in-progress": "In Progress",
  completed: "Completed",
};

const TYPE_LABEL = {
  start: "Start",
  end: "Adjourned",
  discussion: "Discussion",
  decision: "Decision",
  task: "Task",
};

const MISSED_DURATION =
  typeof MEETING?.duration === "number" && typeof JIM_SCENARIO?.disconnectedMin === "number"
    ? Math.max(0, MEETING.duration - JIM_SCENARIO.disconnectedMin)
    : null;

function formatMeetingStatus(rawStatus) {
  if (!rawStatus) return "Catch-Up Ready";
  if (rawStatus === "completed") return "Completed · Reconnected";
  if (rawStatus === "live") return "Live · Reconnected";
  return rawStatus.charAt(0).toUpperCase() + rawStatus.slice(1);
}

/* ─── Summary Card ───────────────────────────────────── */
function SummarySection({ speed, onSpeedChange }) {
  const summaryText =
    speed === "brief" ? MISSED_SUMMARY?.brief : MISSED_SUMMARY?.detailed;
  const keyPoints = Array.isArray(MISSED_SUMMARY?.keyPoints)
    ? MISSED_SUMMARY.keyPoints
    : [];
  const topics = Array.isArray(MISSED_TOPICS) ? MISSED_TOPICS : [];

  return (
    <section className="rz-card rz-summary-card" aria-label="AI Meeting Summary">
      <div className="rz-card__head">
        <div className="rz-section-label">
          <Sparkles size={14} aria-hidden="true" />
          <span>AI SUMMARY</span>
        </div>
        <div className="rz-segmented" role="group" aria-label="Summary detail level">
          {["brief", "detailed"].map((mode) => (
            <button
              key={mode}
              type="button"
              className={`rz-segmented__btn${speed === mode ? " is-active" : ""}`}
              onClick={() => onSpeedChange(mode)}
              aria-pressed={speed === mode}
            >
              {mode === "brief" ? "Brief" : "Detailed"}
            </button>
          ))}
        </div>
      </div>

      {summaryText ? (
        <p className="rz-summary-copy">{summaryText}</p>
      ) : (
        <p className="rz-empty">No meeting summary is available yet.</p>
      )}

      {(JIM_SCENARIO?.disconnectedAt || JIM_SCENARIO?.reason) && (
        <div className="rz-context-box">
          <div className="rz-context-box__head">
            <AlertTriangle size={14} aria-hidden="true" />
            <span>Important Context</span>
          </div>
          <p className="rz-context-box__text">
            {JIM_SCENARIO.disconnectedAt ? `Missed from ${JIM_SCENARIO.disconnectedAt}` : "Catch-up interval"}
            {JIM_SCENARIO.reason ? ` · ${JIM_SCENARIO.reason}` : ""}
          </p>
        </div>
      )}

      {keyPoints.length > 0 && (
        <div className="rz-subsection">
          <h3 className="rz-subhead">Key Discussion Highlights</h3>
          <ul className="rz-highlights">
            {keyPoints.map((pt, idx) => (
              <li key={idx} className="rz-highlights__item">
                <span className="rz-highlights__dot" aria-hidden="true" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {topics.length > 0 && (
        <div className="rz-subsection">
          <h3 className="rz-subhead">Topics Covered</h3>
          <div className="rz-topic-grid">
            {topics.map((topic) => (
              <div key={topic.id} className="rz-topic-chip">
                <span className="rz-topic-chip__tag">{topic.tag}</span>
                <span className="rz-topic-chip__title">{topic.title}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

/* ─── Key Decisions Section ──────────────────────────── */
function DecisionsSection() {
  const decisions = MISSED_EVENTS.filter((e) => e.type === "decision");

  return (
    <section className="rz-section" aria-label="Key Decisions">
      <div className="rz-section__head">
        <div className="rz-section-label">
          <CheckCircle2 size={14} aria-hidden="true" />
          <span>KEY DECISIONS</span>
        </div>
        <span className="rz-count-pill">{decisions.length}</span>
      </div>

      {decisions.length === 0 ? (
        <div className="rz-empty-card">No decisions were recorded during the missed window.</div>
      ) : (
        <div className="rz-card-list">
          {decisions.map((decision, idx) => {
            const owner = decision.speaker ? PARTICIPANT_MAP[decision.speaker] : null;
            const contributors = (decision.contributors || [])
              .map((id) => PARTICIPANT_MAP[id])
              .filter(Boolean);
            const responsible = owner
              ? owner.name
              : contributors.length > 0
                ? contributors.map((p) => p.name).join(", ")
                : null;

            return (
              <article key={decision.id} className="rz-decision-card">
                <div className="rz-decision-card__top">
                  <span className="rz-num-badge">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <div className="rz-decision-card__heading">
                    <h4 className="rz-decision-card__title">{decision.title}</h4>
                    {decision.timestamp && (
                      <span className="rz-decision-card__time">{decision.timestamp}</span>
                    )}
                  </div>
                  <span className="rz-outcome-badge">
                    {decision.decision?.outcome || "Approved"}
                  </span>
                </div>

                <p className="rz-decision-card__desc">{decision.summary}</p>

                <div className="rz-decision-card__meta">
                  {responsible && (
                    <span className="rz-meta-chip">
                      <UserCheck size={12} aria-hidden="true" />
                      <span>Lead: {responsible}</span>
                    </span>
                  )}
                  {decision.decision?.discount && (
                    <span className="rz-meta-chip">Terms: {decision.decision.discount} off</span>
                  )}
                  {decision.decision?.effectiveDate && (
                    <span className="rz-meta-chip">Effective {decision.decision.effectiveDate}</span>
                  )}
                  {decision.decision?.budget && (
                    <span className="rz-meta-chip">Budget {decision.decision.budget}</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* ─── Action Items Section ───────────────────────────── */
function ActionItemsSection() {
  const [scope, setScope] = useState("all"); // 'all' | 'mine'
  const allTasks = Array.isArray(MEETING?.tasks) ? MEETING.tasks : [];
  const tasks = scope === "mine" ? JIM_TASKS : allTasks;

  return (
    <section className="rz-section" aria-label="Action Items">
      <div className="rz-section__head">
        <div className="rz-section-label">
          <ListChecks size={14} aria-hidden="true" />
          <span>ACTION ITEMS</span>
        </div>
        <div className="rz-segmented" role="group" aria-label="Filter action items">
          <button
            type="button"
            className={`rz-segmented__btn${scope === "all" ? " is-active" : ""}`}
            onClick={() => setScope("all")}
            aria-pressed={scope === "all"}
          >
            All ({allTasks.length})
          </button>
          <button
            type="button"
            className={`rz-segmented__btn${scope === "mine" ? " is-active" : ""}`}
            onClick={() => setScope("mine")}
            aria-pressed={scope === "mine"}
          >
            Yours ({JIM_TASKS.length})
          </button>
        </div>
      </div>

      {tasks.length === 0 ? (
        <div className="rz-empty-card">No action items match this view.</div>
      ) : (
        <div className="rz-card-list">
          {tasks.map((task) => {
            const owner = task.owner ? PARTICIPANT_MAP[task.owner] : null;
            const statusKey = task.status && STATUS_LABEL[task.status] ? task.status : null;

            return (
              <article key={task.id} className="rz-action-card">
                <div className="rz-action-card__top">
                  <h4 className="rz-action-card__title">{task.title}</h4>
                  {statusKey && (
                    <span className={`rz-status-badge rz-status-badge--${statusKey}`}>
                      {STATUS_LABEL[statusKey]}
                    </span>
                  )}
                </div>

                {task.description && (
                  <p className="rz-action-card__desc">{task.description}</p>
                )}

                <div className="rz-action-card__meta">
                  {owner && (
                    <span className="rz-meta-chip">
                      <span className="rz-avatar-dot" style={{ background: owner.color }}>
                        {owner.avatar}
                      </span>
                      <span>
                        {owner.name}
                        {task.owner === JIM_SCENARIO.participantId ? " (You)" : ""}
                      </span>
                    </span>
                  )}
                  {task.dueDate && (
                    <span className="rz-meta-chip">
                      <Calendar size={12} aria-hidden="true" />
                      <span>Due {task.dueDate}</span>
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* ─── Meeting Timeline Section ───────────────────────── */
function TimelineSection() {
  const [showFull, setShowFull] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const events = showFull ? MEETING?.timeline || [] : MISSED_EVENTS;

  return (
    <section className="rz-section" aria-label="Meeting Timeline">
      <div className="rz-section__head">
        <div className="rz-section-label">
          <GitCommitHorizontal size={14} aria-hidden="true" />
          <span>MEETING TIMELINE</span>
        </div>
        <div className="rz-segmented" role="group" aria-label="Timeline scope">
          <button
            type="button"
            className={`rz-segmented__btn${!showFull ? " is-active" : ""}`}
            onClick={() => setShowFull(false)}
            aria-pressed={!showFull}
          >
            Missed ({MISSED_EVENTS.length})
          </button>
          <button
            type="button"
            className={`rz-segmented__btn${showFull ? " is-active" : ""}`}
            onClick={() => setShowFull(true)}
            aria-pressed={showFull}
          >
            Full ({MEETING?.timeline?.length || 0})
          </button>
        </div>
      </div>

      {events.length === 0 ? (
        <div className="rz-empty-card">No discussion timeline points recorded.</div>
      ) : (
        <div className="rz-timeline-list">
          {events.map((entry, idx) => {
            const speaker = entry.speaker ? PARTICIPANT_MAP[entry.speaker] : null;
            const isLast = idx === events.length - 1;
            const isExpanded = expandedId === entry.id;

            return (
              <div key={entry.id} className={`rz-tl-node rz-tl-node--${entry.type}`}>
                <div className="rz-tl-rail" aria-hidden="true">
                  <span className="rz-tl-marker" />
                  {!isLast && <span className="rz-tl-stem" />}
                </div>

                <button
                  type="button"
                  className="rz-tl-card"
                  onClick={() => setExpandedId((cur) => (cur === entry.id ? null : entry.id))}
                  aria-expanded={isExpanded}
                >
                  <div className="rz-tl-card__top">
                    <div className="rz-tl-card__badges">
                      {entry.timestamp && (
                        <span className="rz-tl-time">{entry.timestamp}</span>
                      )}
                      <span className="rz-tl-type">
                        {TYPE_LABEL[entry.type] || entry.type}
                      </span>
                    </div>
                    {entry.details && (
                      <span className="rz-tl-toggle" aria-hidden="true">
                        {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                      </span>
                    )}
                  </div>

                  <h4 className="rz-tl-card__title">{entry.title}</h4>
                  <p className="rz-tl-card__summary">{entry.summary}</p>

                  {isExpanded && entry.details && (
                    <p className="rz-tl-card__details">{entry.details}</p>
                  )}

                  {speaker && (
                    <span className="rz-tl-speaker">
                      <span className="rz-avatar-dot" style={{ background: speaker.color }}>
                        {speaker.avatar}
                      </span>
                      {speaker.name}
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* ─── Transcript Section ─────────────────────────────── */
function TranscriptSection() {
  const [filter, setFilter] = useState("");
  const excerpts = Array.isArray(MISSED_TRANSCRIPT) ? MISSED_TRANSCRIPT : [];
  const lines = excerpts.filter(
    (item) =>
      !filter.trim() ||
      item.speaker.toLowerCase().includes(filter.toLowerCase()) ||
      item.line.toLowerCase().includes(filter.toLowerCase()),
  );

  return (
    <section className="rz-section" aria-label="Meeting Transcript">
      <div className="rz-section__head">
        <div className="rz-section-label">
          <FileText size={14} aria-hidden="true" />
          <span>MEETING TRANSCRIPT</span>
        </div>
        <span className="rz-count-pill">{lines.length}</span>
      </div>

      <input
        type="search"
        className="rz-search-input"
        placeholder="Filter transcript by speaker or keyword…"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        aria-label="Filter meeting transcript"
      />

      {lines.length === 0 ? (
        <div className="rz-empty-card">
          {excerpts.length === 0
            ? "No transcript excerpts available."
            : `No transcript lines match "${filter}".`}
        </div>
      ) : (
        <div className="rz-transcript-list">
          {lines.map((entry) => {
            const p = PARTICIPANT_MAP[entry.speakerId];
            return (
              <div key={entry.id} className="rz-transcript-item">
                <div className="rz-transcript-item__head">
                  <span className="rz-transcript-item__speaker" style={{ color: p?.color || "#2dd4bf" }}>
                    {entry.speaker}
                  </span>
                  {entry.time && <span className="rz-transcript-item__time">{entry.time}</span>}
                </div>
                <p className="rz-transcript-item__line">“{entry.line}”</p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* ─── Private Ask AI Section ─────────────────────────── */
function AskAISection() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [error, setError] = useState("");
  const [lastQuery, setLastQuery] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typing]);

  const send = useCallback(
    async (query, { skipUser = false } = {}) => {
      const q = query.trim();
      if (!q) {
        setError("Please enter a private AI question before sending.");
        return;
      }
      setError("");
      setLastQuery("");
      if (!skipUser) {
        setInput("");
        setMessages((prev) => [...prev, { id: Date.now(), role: "user", text: q }]);
      }
      setTyping(true);
      try {
        if (q.toLowerCase() === "/error" || q.toLowerCase().includes("simulate error")) {
          throw new Error("Private RE:JOIN AI failed to respond. Please retry.");
        }
        let answer;
        try {
          const aiResult = await queryWorkersAI({
            stationId: "rejoin-zone",
            query: q,
            history: messages.map((m) => ({
              role: m.role === "ai" ? "assistant" : m.role,
              text: m.text,
            })),
          });
          answer = aiResult.answer;
        } catch {
          answer = askAI(q).answer;
        }
        setMessages((prev) => [...prev, { id: Date.now() + 1, role: "ai", text: answer }]);
      } catch (err) {
        setLastQuery(q);
        setError(err?.message || "Unable to fetch private catch-up answer.");
      } finally {
        setTyping(false);
      }
    },
    [messages],
  );

  return (
    <section className="rz-card rz-ask-card" aria-label="Private AI Assistant">
      <div className="rz-card__head">
        <div className="rz-section-label">
          <MessageSquare size={14} aria-hidden="true" />
          <span>ASK RE:JOIN AI</span>
        </div>
        <span className="rz-private-pill">
          <Lock size={11} aria-hidden="true" />
          <span>Private</span>
        </span>
      </div>

      {messages.length > 0 && (
        <div className="rz-chat-log" role="log" aria-live="polite">
          {messages.map((m) => (
            <div key={m.id} className={`rz-chat-msg rz-chat-msg--${m.role}`}>
              <p className="rz-chat-bubble">{m.text}</p>
            </div>
          ))}
          {typing && (
            <div className="rz-chat-msg rz-chat-msg--ai" aria-label="AI is typing">
              <div className="rz-typing">
                <span className="rz-typing__dot" />
                <span className="rz-typing__dot" />
                <span className="rz-typing__dot" />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      )}

      <div className="rz-prompt-chips">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            className="rz-prompt-chip"
            disabled={typing}
            onClick={() => send(q)}
          >
            {q}
          </button>
        ))}
      </div>

      {error && (
        <div className="rz-error-banner" role="alert">
          <span>{error}</span>
          {lastQuery && (
            <button
              type="button"
              className="rz-retry-btn"
              onClick={() => send(lastQuery, { skipUser: true })}
            >
              <RotateCcw size={12} aria-hidden="true" />
              <span>Retry</span>
            </button>
          )}
        </div>
      )}

      <form
        className="rz-ask-form"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <input
          className="rz-ask-input"
          type="text"
          placeholder="Ask about missed decisions, tasks, or context…"
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            if (error) setError("");
          }}
          disabled={typing}
          aria-label="Ask AI a private question"
          autoComplete="off"
          maxLength={300}
        />
        <button
          className="rz-send-btn"
          type="submit"
          disabled={typing}
          aria-label="Send question"
        >
          <Send size={16} aria-hidden="true" />
        </button>
      </form>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════
   Main RejoinZone Component
   ═══════════════════════════════════════════════════════ */
export default function RejoinZone({ isOpen, onClose, onReturn, variant = "desktop" }) {
  const [speed, setSpeed] = useState("brief");
  const [section, setSection] = useState("all"); // 'all' | 'summary' | 'decisions' | 'actions' | 'timeline' | 'transcript' | 'ask'

  useEffect(() => {
    if (!isOpen) return undefined;
    const handler = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isAR = variant === "ar";
  const missedDecisionsCount = MISSED_EVENTS.filter((e) => e.type === "decision").length;

  return (
    <div
      className={`rz-overlay${isAR ? " rz-overlay--ar" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="RE:JOIN AI Meeting Intelligence"
      data-panel-id="rejoin-zone"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className={`rz-panel${isAR ? " rz-panel--ar" : ""}`}>
        {/* ── Header ── */}
        <header className="rz-header">
          <div className="rz-header__top">
            <div className="rz-brand">
              <div className="rz-brand__mark" aria-hidden="true">
                <Sparkles size={16} />
              </div>
              <div className="rz-brand__copy">
                <div className="rz-brand__kicker">
                  <strong>RE:JOIN</strong>
                  <span>AI MEETING INTELLIGENCE</span>
                </div>
                <p className="rz-brand__subtitle">
                  Your meetings. Your decisions. Never miss a moment.
                </p>
              </div>
            </div>

            <button
              className="rz-close"
              onClick={onClose}
              type="button"
              aria-label="Close RE:JOIN Zone"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="rz-meeting-bar">
            <div className="rz-meeting-bar__main">
              <span className="rz-status-pill">
                <CircleDot size={11} aria-hidden="true" />
                <span>{formatMeetingStatus(MEETING?.status)}</span>
              </span>
              <h2 className="rz-meeting-title">
                {MEETING?.title || "Meeting Intelligence"}
              </h2>
            </div>

            {(MEETING?.date || MEETING?.duration) && (
              <div className="rz-meeting-meta">
                {MEETING?.date && (
                  <span className="rz-meeting-meta__item">
                    <Calendar size={12} aria-hidden="true" />
                    <span>{MEETING.date}</span>
                  </span>
                )}
                {typeof MEETING?.duration === "number" && (
                  <span className="rz-meeting-meta__item">
                    <Clock size={12} aria-hidden="true" />
                    <span>
                      {MEETING.duration} min
                      {MISSED_DURATION !== null ? ` (${MISSED_DURATION} min missed)` : ""}
                    </span>
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="rz-nav-pills" role="tablist" aria-label="Dashboard sections">
            {[
              { id: "all", label: "Overview" },
              { id: "summary", label: "Summary" },
              { id: "decisions", label: `Decisions (${missedDecisionsCount})` },
              { id: "actions", label: `Actions (${MEETING?.tasks?.length || 0})` },
              { id: "timeline", label: "Timeline" },
              { id: "transcript", label: "Transcript" },
              { id: "ask", label: "Ask AI" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={section === item.id}
                className={`rz-nav-pill${section === item.id ? " is-active" : ""}`}
                onClick={() => setSection(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </header>

        {/* ── Scrollable Dashboard Body ── */}
        <div className="rz-body">
          {(section === "all" || section === "summary") && (
            <SummarySection speed={speed} onSpeedChange={setSpeed} />
          )}
          {(section === "all" || section === "decisions") && <DecisionsSection />}
          {(section === "all" || section === "actions") && <ActionItemsSection />}
          {(section === "all" || section === "timeline") && <TimelineSection />}
          {section === "transcript" && <TranscriptSection />}
          {(section === "all" || section === "ask") && <AskAISection />}
        </div>

        {/* ── Footer ── */}
        <footer className="rz-footer">
          <button
            className="rz-rejoin-btn"
            type="button"
            onClick={() => {
              onReturn?.();
              onClose?.();
            }}
          >
            <span>Rejoin Workspace</span>
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </footer>
      </div>
    </div>
  );
}
