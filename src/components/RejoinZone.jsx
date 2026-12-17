/**
 * RejoinZone.jsx — RE:JOIN AI · Dunder Mifflinverse
 *
 * Prop contract (Member 4):
 *   isOpen    {boolean}   — show/hide the panel
 *   onClose   {function}  — called on close / Escape / backdrop click
 *   onReturn  {function}  — optional: called when user clicks "REJOIN THE WORKSPACE"
 */
import { useState, useEffect, useRef, useCallback } from "react";
import { MEETING, PARTICIPANT_MAP } from "../data/meetingData.js";
import {
  MISSED_EVENTS, JIM_TASKS, JIM_SCENARIO, JIM,
  MISSED_SUMMARY, MISSED_TOPICS, MISSED_TRANSCRIPT,
  askAI, SUGGESTED_QUESTIONS,
} from "../data/rejoinData.js";
import { askMeeting, summarizeMeeting } from "../services/aiWorkerService.js";
import "./RejoinZone.css";

/* ─── Config ─────────────────────────────────────────── */
const TYPE_COLOR = {
  start:      "#64748b",
  end:        "#64748b",
  discussion: "#00d4ff",
  decision:   "#a855f7",
  task:       "#00ff9d",
};

const TYPE_ICON = {
  start:      "▶",
  end:        "■",
  discussion: "◉",
  decision:   "⚡",
  task:       "✓",
};

const STATUS_COLOR = {
  pending:       "#ffb800",
  "in-progress": "#00d4ff",
  completed:     "#00ff9d",
};

const PRIORITY_COLOR = {
  high:   "#ff6b6b",
  medium: "#ffb800",
  low:    "#64748b",
};

const MISSED_DURATION = MEETING.duration - JIM_SCENARIO.disconnectedMin;

/* ─── StatCard ───────────────────────────────────────── */
function StatCard({ value, label, color }) {
  return (
    <div className="rz-stat" style={{ "--sc": color }}>
      <span className="rz-stat__val">{value}</span>
      <span className="rz-stat__label">{label}</span>
    </div>
  );
}

/* ─── SpeedToggle ────────────────────────────────────── */
function SpeedToggle({ value, onChange }) {
  return (
    <div className="rz-speed">
      <span className="rz-speed__label">Catch-up mode</span>
      <div className="rz-speed__group">
        {["brief", "detailed"].map((m) => (
          <button
            key={m}
            className={`rz-speed__btn${value === m ? " rz-speed__btn--active" : ""}`}
            onClick={() => onChange(m)}
            type="button"
            aria-pressed={value === m}
          >
            {m.charAt(0).toUpperCase() + m.slice(1)}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ─── SummaryTab ─────────────────────────────────────── */
function SummaryTab({ speed, liveSummary }) {
  const isLive = liveSummary?.source === "live";
  const text = isLive
    ? liveSummary.summary
    : (speed === "brief" ? MISSED_SUMMARY.brief : MISSED_SUMMARY.detailed);
  const topics = isLive && liveSummary.topics?.length > 0
    ? liveSummary.topics.map((title, idx) => ({ id: `live-${idx}`, tag: "Topic", title }))
    : MISSED_TOPICS;

  return (
    <div className="rz-summary" key={`${speed}-${liveSummary?.source || "demo"}`}>
      <p className="rz-summary__text">{text}</p>

      <div className="rz-summary__section">
        <h4 className="rz-sh">Key Takeaways From Your Absence</h4>
        <ul className="rz-summary__list">
          {MISSED_SUMMARY.keyPoints.map((pt, i) => (
            <li key={i} className="rz-summary__point">
              <span className="rz-summary__bullet" aria-hidden="true">◈</span>
              {pt}
            </li>
          ))}
        </ul>
      </div>

      <div className="rz-summary__section">
        <h4 className="rz-sh">Topics Covered While You Were Away</h4>
        <div className="rz-topic-pills">
          {topics.map((t) => (
            <span key={t.id} className="rz-topic-pill">
              <strong>{t.tag}:</strong> {t.title}
            </span>
          ))}
        </div>
      </div>

      <div className="rz-summary__section">
        <h4 className="rz-sh">Still In The Room When You Left</h4>
        <div className="rz-summary__people">
          {MEETING.participants.map((p) => (
            <span
              key={p.id}
              className={`rz-person${p.id === "jim" ? " rz-person--you" : ""}`}
              style={{ "--pc": p.color }}
            >
              <span className="rz-person__av">{p.avatar}</span>
              <span className="rz-person__name">
                {p.id === "jim" ? `${p.name} (You)` : p.name}
              </span>
              <span className="rz-person__role">{p.role}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─── TimelineTab (missed events only) ──────────────── */
function TimelineTab() {
  const [expandedId, setExpanded] = useState(null);

  return (
    <div className="rz-timeline">
      {MISSED_EVENTS.map((entry, i) => {
        const color   = TYPE_COLOR[entry.type] ?? "#64748b";
        const icon    = TYPE_ICON[entry.type]  ?? "◉";
        const speaker = PARTICIPANT_MAP[entry.speaker];
        const isLast  = i === MISSED_EVENTS.length - 1;
        const isOpen  = expandedId === entry.id;

        return (
          <div
            key={entry.id}
            className={`rz-tl-item rz-tl-item--${entry.type}`}
            style={{ "--tc": color }}
          >
            <div className="rz-tl-connector">
              <span className="rz-tl-icon">{icon}</span>
              {!isLast && <span className="rz-tl-line" />}
            </div>

            <button
              className={`rz-tl-content${isOpen ? " rz-tl-content--open" : ""}`}
              onClick={() => setExpanded((id) => (id === entry.id ? null : entry.id))}
              type="button"
              aria-expanded={isOpen}
            >
              <div className="rz-tl-row">
                <span className="rz-tl-time">{entry.timestamp}</span>
                <span className="rz-tl-title">{entry.title}</span>
                <span className="rz-tl-chevron" aria-hidden="true">
                  {isOpen ? "▲" : "▼"}
                </span>
              </div>
              <p className="rz-tl-summary">{entry.summary}</p>
              {isOpen && entry.details && (
                <p className="rz-tl-details">{entry.details}</p>
              )}
              {speaker && (
                <span className="rz-tl-speaker" style={{ color: speaker.color }}>
                  {speaker.avatar} {speaker.name}
                </span>
              )}
            </button>
          </div>
        );
      })}
    </div>
  );
}

/* ─── DecisionsTab (missed decisions only) ──────────── */
function DecisionsTab({ liveSummary }) {
  const [openId, setOpen] = useState(null);
  const liveDecisions =
    liveSummary?.source === "live" && Array.isArray(liveSummary.decisions)
      ? liveSummary.decisions.map((d, idx) => ({
          id: `live-dec-${idx}`,
          title: d.title,
          timestamp: d.timestamp || "Missed interval",
          summary: d.details || d.title,
          decision: { outcome: "Recorded" },
        }))
      : null;
  const decisions = liveDecisions && liveDecisions.length > 0
    ? liveDecisions
    : MISSED_EVENTS.filter((e) => e.type === "decision");

  if (decisions.length === 0) {
    return <p className="rz-empty">No decisions were recorded after you disconnected.</p>;
  }

  return (
    <div className="rz-decisions">
      {decisions.map((d) => {
        const isOpen = openId === d.id;
        return (
          <div key={d.id} className={`rz-decision${isOpen ? " rz-decision--open" : ""}`}>
            <button
              className="rz-decision__header"
              onClick={() => setOpen((id) => (id === d.id ? null : d.id))}
              type="button"
              aria-expanded={isOpen}
            >
              <span className="rz-decision__icon" aria-hidden="true">⚡</span>
              <div className="rz-decision__info">
                <span className="rz-decision__title">{d.title}</span>
                <span className="rz-decision__time">{d.timestamp}</span>
              </div>
              <span className="rz-decision__badge">{d.decision?.outcome ?? "Approved"}</span>
              <span className="rz-decision__chevron" aria-hidden="true">
                {isOpen ? "▲" : "▼"}
              </span>
            </button>

            {isOpen && (
              <div className="rz-decision__body">
                <p className="rz-decision__summary">{d.summary}</p>

                {d.decision && (
                  <dl className="rz-decision__dl">
                    {d.decision.votes && (
                      <><dt>Vote</dt><dd>{d.decision.votes.for}–{d.decision.votes.against}</dd></>
                    )}
                    {d.decision.budget && (
                      <><dt>Budget</dt><dd>{d.decision.budget}</dd></>
                    )}
                    {d.decision.name && (
                      <><dt>Name</dt><dd>"{d.decision.name}"</dd></>
                    )}
                    {d.decision.discount && (
                      <><dt>Discount</dt><dd>{d.decision.discount}</dd></>
                    )}
                    {d.decision.minOrder && (
                      <><dt>Min Order</dt><dd>{d.decision.minOrder}</dd></>
                    )}
                    {d.decision.effectiveDate && (
                      <><dt>Effective</dt><dd>{d.decision.effectiveDate}</dd></>
                    )}
                    {d.decision.deadline && (
                      <><dt>Date</dt><dd>{d.decision.deadline}</dd></>
                    )}
                  </dl>
                )}

                {d.contributors?.length > 0 && (
                  <div className="rz-decision__who">
                    {d.contributors.map((id) => {
                      const p = PARTICIPANT_MAP[id];
                      if (!p) return null;
                      return (
                        <span key={id} className="rz-who-chip" style={{ "--pc": p.color }}>
                          {p.avatar} {p.name}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ─── TasksTab (Jim's tasks / live action items) ───── */
function TasksTab({ liveSummary }) {
  const liveTasks =
    liveSummary?.source === "live" && Array.isArray(liveSummary.actionItems)
      ? liveSummary.actionItems.map((item, idx) => ({
          id: `live-task-${idx}`,
          title: item.task,
          description: item.owner ? `Assigned owner: ${item.owner}` : "Owner: Unassigned",
          ownerName: item.owner || "Unassigned",
          status: "pending",
          priority: "medium",
          dueDate: item.dueDate || "Not specified",
        }))
      : null;
  const items = liveTasks && liveTasks.length > 0 ? liveTasks : JIM_TASKS;

  return (
    <div className="rz-tasks">
      {items.map((task) => {
        const owner     = PARTICIPANT_MAP[task.owner];
        const statusC   = STATUS_COLOR[task.status]      ?? "#ffb800";
        const priorityC = PRIORITY_COLOR[task.priority]  ?? "#ffb800";

        return (
          <div key={task.id} className="rz-task" style={{ "--tc": statusC }}>
            <div className="rz-task__bar" />
            <div className="rz-task__body">
              <div className="rz-task__header">
                <span className="rz-task__title">{task.title}</span>
                <span className="rz-task__priority" style={{ color: priorityC }}>
                  {task.priority}
                </span>
              </div>
              <p className="rz-task__desc">{task.description}</p>
              <div className="rz-task__meta">
                {owner ? (
                  <span className="rz-task__owner" style={{ "--pc": owner.color }}>
                    <span className="rz-task__owner-av">{owner.avatar}</span>
                    {owner.name}
                  </span>
                ) : task.ownerName ? (
                  <span className="rz-task__owner" style={{ "--pc": "#00d4ff" }}>
                    <span className="rz-task__owner-av">{task.ownerName.slice(0, 2).toUpperCase()}</span>
                    {task.ownerName}
                  </span>
                ) : null}
                <span className="rz-task__status" style={{ color: statusC }}>
                  {task.status.replace("-", " ")}
                </span>
                <span className="rz-task__due">Due {task.dueDate}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ─── TopicsTab ─────────────────────────────────────── */
function TopicsTab() {
  return (
    <div className="rz-topics">
      {MISSED_TOPICS.map((topic) => {
        const speaker = PARTICIPANT_MAP[topic.lead];
        return (
          <article key={topic.id} className="rz-topic-card">
            <div className="rz-topic-card__top">
              <span className="rz-topic-card__tag">{topic.tag}</span>
              <span className="rz-topic-card__time">{topic.timeRange}</span>
            </div>
            <h4 className="rz-topic-card__title">{topic.title}</h4>
            <p className="rz-topic-card__desc">{topic.takeaway}</p>
            {speaker && (
              <span className="rz-tl-speaker" style={{ color: speaker.color }}>
                {speaker.avatar} Led by {speaker.name}
              </span>
            )}
          </article>
        );
      })}
    </div>
  );
}

/* ─── TranscriptTab (sample transcript support) ───────── */
function TranscriptTab() {
  const [filter, setFilter] = useState("");
  const lines = MISSED_TRANSCRIPT.filter(
    (item) =>
      !filter.trim() ||
      item.speaker.toLowerCase().includes(filter.toLowerCase()) ||
      item.line.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div className="rz-transcript">
      <div className="rz-transcript__bar">
        <span className="rz-transcript__meta">
          Sample Transcript · 10:48 AM – 11:15 AM ({MISSED_TRANSCRIPT.length} excerpts)
        </span>
        <input
          type="search"
          className="rz-transcript__search"
          placeholder="Filter transcript by speaker or keyword…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          aria-label="Filter sample transcript"
        />
      </div>
      {lines.length === 0 ? (
        <p className="rz-empty">No transcript lines match "{filter}".</p>
      ) : (
        <div className="rz-transcript__list">
          {lines.map((entry) => {
            const p = PARTICIPANT_MAP[entry.speakerId];
            return (
              <div key={entry.id} className="rz-transcript__row">
                <span className="rz-transcript__time">{entry.time}</span>
                <span
                  className="rz-transcript__speaker"
                  style={{ color: p?.color || "#00d4ff" }}
                >
                  {entry.speaker}:
                </span>
                <span className="rz-transcript__line">“{entry.line}”</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ─── Ask AI section (Private AI question box) ─────────── */
function AskAISection({ missedInterval }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput]       = useState("");
  const [typing, setTyping]     = useState(false);
  const [error, setError]       = useState("");
  const [lastQuery, setLastQuery] = useState("");
  const bottomRef               = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typing]);

  const send = useCallback(async (query, { skipUser = false } = {}) => {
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
      const aiResult = await askMeeting({
        meetingId: MEETING.id,
        question: q,
        missedInterval,
        fallbackOnError: true,
      });
      const answer = aiResult.answer || askAI(q).answer;
      const sourceLabel = aiResult.source === "live" ? "Live AI · Sam" : "Demo Fallback";
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, role: "ai", text: `${answer}\n\n[${sourceLabel}]` },
      ]);
    } catch (err) {
      setLastQuery(q);
      setError(err?.message || "Unable to fetch private catch-up answer.");
    } finally {
      setTyping(false);
    }
  }, [missedInterval]);

  return (
    <section className="rz-ask" aria-label="Private AI question box">
      <div className="rz-ask__header">
        <span className="rz-ask__icon" aria-hidden="true">◈</span>
        <span className="rz-ask__title">Private AI Question Box · Ask About What You Missed</span>
        <span className="rz-ask__private">Private to you</span>
      </div>

      {messages.length > 0 && (
        <div className="rz-ask__msgs" role="log" aria-live="polite">
          {messages.map((m) => (
            <div key={m.id} className={`rz-ask-msg rz-ask-msg--${m.role}`}>
              <p className="rz-ask-bubble">{m.text}</p>
            </div>
          ))}
          {typing && (
            <div className="rz-ask-msg rz-ask-msg--ai">
              <div className="rz-ask-typing">
                <span className="rz-dot" />
                <span className="rz-dot" />
                <span className="rz-dot" />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      )}

      <div className="rz-ask__suggs">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            className="rz-ask-chip"
            type="button"
            onClick={() => send(q)}
          >
            {q}
          </button>
        ))}
      </div>

      {error && (
        <div className="rz-ask__error" role="alert">
          <span>{error}</span>
          {lastQuery && (
            <button
              type="button"
              className="rz-ask__retry"
              onClick={() => send(lastQuery, { skipUser: true })}
            >
              Retry
            </button>
          )}
        </div>
      )}

      <form
        className="rz-ask__form"
        onSubmit={(e) => { e.preventDefault(); send(input); }}
      >
        <input
          className="rz-ask__input"
          type="text"
          placeholder="Ask privately about what happened while you were away…"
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
          className="rz-ask__send"
          type="submit"
          disabled={typing}
          aria-label="Send question"
        >
          ➤
        </button>
      </form>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════
   Main RejoinZone component
   ═══════════════════════════════════════════════════════ */
export default function RejoinZone({ isOpen, onClose, onReturn }) {
  const [speed, setSpeed] = useState("brief");
  const [tab, setTab]     = useState("summary");
  const [intervalStart, setIntervalStart] = useState(JIM_SCENARIO.disconnectedAt);
  const [intervalEnd, setIntervalEnd]     = useState(MEETING.endTime);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError]     = useState("");
  const [liveSummary, setLiveSummary]       = useState(null);

  const loadSummary = useCallback(async (startVal, endVal, signal) => {
    setSummaryLoading(true);
    setSummaryError("");
    const result = await summarizeMeeting({
      meetingId: MEETING.id,
      missedInterval: { start: startVal, end: endVal },
      signal,
      fallbackOnError: true,
    });
    if (signal?.aborted) return;
    setLiveSummary(result);
    if (!result.ok && result.error?.status === 400) {
      setSummaryError(result.error.message);
    }
    setSummaryLoading(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    const controller = new AbortController();
    loadSummary(JIM_SCENARIO.disconnectedAt, MEETING.endTime, controller.signal);
    return () => controller.abort();
  }, [isOpen, loadSummary]);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, onClose]);

  const missedDecisions   = MISSED_EVENTS.filter((e) => e.type === "decision").length;
  const missedDiscussions = MISSED_EVENTS.filter((e) => e.type === "discussion").length;
  const activeInterval    = { start: intervalStart, end: intervalEnd };

  if (!isOpen) return null;

  return (
    <div
      className="rz-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="RE:JOIN Zone"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="rz-panel">

        {/* ── Header ── */}
        <header className="rz-header">
          <div className="rz-header__badge" aria-label="RE:JOIN Zone">RE:JOIN</div>
          <div className="rz-header__info">
            <h2 className="rz-header__title">
              Catch Up on <em>{MEETING.title}</em>
            </h2>
            <span className="rz-header__meta">
              {MEETING.date} · You were away from {JIM_SCENARIO.disconnectedAt}
            </span>
          </div>
          <div className="rz-banner" title={JIM_SCENARIO.reason}>
            <span className="rz-banner__av" style={{ background: JIM.color }}>
              {JIM.avatar}
            </span>
            <span className="rz-banner__name">{JIM.name}</span>
            <span className="rz-banner__dot" aria-hidden="true" />
            <span className="rz-banner__status">Reconnected</span>
          </div>
          <button
            className="rz-close"
            onClick={onClose}
            type="button"
            aria-label="Close RE:JOIN Zone"
          >
            ✕
          </button>
        </header>

        {/* ── Stats bar ── */}
        <div className="rz-stats">
          <StatCard value={MISSED_EVENTS.length}  label="Events Missed"  color="#00d4ff" />
          <StatCard value={missedDecisions}        label="Decisions"      color="#a855f7" />
          <StatCard value={missedDiscussions}      label="Discussions"    color="#4d79ff" />
          <StatCard value={JIM_TASKS.length}       label="Tasks Assigned" color="#00ff9d" />
          <StatCard value={`${MISSED_DURATION}m`}  label="Time Away"      color="#ffb800" />
        </div>

        {/* ── Controls ── */}
        <div className="rz-controls">
          <SpeedToggle value={speed} onChange={setSpeed} />
          <form
            className="rz-interval"
            onSubmit={(e) => {
              e.preventDefault();
              loadSummary(intervalStart, intervalEnd);
            }}
          >
            <label className="rz-interval__label">
              Missed
              <input
                type="text"
                className="rz-interval__input"
                value={intervalStart}
                onChange={(e) => setIntervalStart(e.target.value)}
                aria-label="Missed interval start time"
              />
            </label>
            <span className="rz-interval__sep">–</span>
            <input
              type="text"
              className="rz-interval__input"
              value={intervalEnd}
              onChange={(e) => setIntervalEnd(e.target.value)}
              aria-label="Missed interval end time"
            />
            <button type="submit" className="rz-interval__btn" disabled={summaryLoading}>
              {summaryLoading ? "Syncing…" : "Catch Up"}
            </button>
            <span className={`rz-source-pill rz-source-pill--${liveSummary?.source === "live" ? "live" : "demo"}`}>
              {summaryLoading
                ? "Syncing Sam…"
                : liveSummary?.source === "live"
                  ? "Live AI · Sam"
                  : "Demo Fallback"}
            </span>
          </form>
          <nav className="rz-tabs" role="tablist" aria-label="Catch-up sections">
            {["summary", "topics", "decisions", "tasks", "transcript", "timeline"].map((t) => (
              <button
                key={t}
                className={`rz-tab${tab === t ? " rz-tab--active" : ""}`}
                onClick={() => setTab(t)}
                role="tab"
                aria-selected={tab === t}
                type="button"
              >
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </nav>
        </div>

        {summaryError && (
          <div className="rz-ask__error" role="alert" style={{ margin: "0 20px 8px" }}>
            <span>{summaryError}</span>
          </div>
        )}

        {/* ── Body ── */}
        <div className="rz-body">
          {tab === "summary"    && <SummaryTab    speed={speed} liveSummary={liveSummary} />}
          {tab === "topics"     && <TopicsTab     />}
          {tab === "decisions"  && <DecisionsTab  liveSummary={liveSummary} />}
          {tab === "tasks"      && <TasksTab      liveSummary={liveSummary} />}
          {tab === "transcript" && <TranscriptTab />}
          {tab === "timeline"   && <TimelineTab   />}
        </div>

        {/* ── Ask AI ── */}
        <AskAISection missedInterval={activeInterval} />

        {/* ── REJOIN button ── */}
        <div className="rz-rejoin-wrap">
          <button
            className="rz-rejoin-btn"
            type="button"
            onClick={() => { onReturn?.(); onClose(); }}
          >
            <span className="rz-rejoin-btn__icon" aria-hidden="true">▶</span>
            REJOIN THE WORKSPACE
          </button>
        </div>

        {/* ── Footer ── */}
        <footer className="rz-footer">
          <span className="rz-footer__ai">◈ AI-generated summary from meeting transcript</span>
          <span className="rz-footer__sep">·</span>
          <span>{MEETING.location}</span>
        </footer>
      </div>
    </div>
  );
}
