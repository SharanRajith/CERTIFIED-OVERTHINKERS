import { useState, useMemo, useCallback, useEffect } from "react";
import { MEETING, PARTICIPANT_MAP } from "../data/meetingData.js";
import "./MemoryWall.css";

/* ─── Config maps ─────────────────────────────────────── */
const TYPE_CFG = {
  start:      { label: "Start",      color: "#64748b", icon: "▶" },
  end:        { label: "End",        color: "#64748b", icon: "■" },
  discussion: { label: "Discussion", color: "#00d4ff", icon: "◉" },
  decision:   { label: "Decision",   color: "#a855f7", icon: "⚡" },
  task:       { label: "Task",       color: "#00ff9d", icon: "✓" },
};

const STATUS_CFG = {
  pending:     { label: "Pending",     color: "#ffb800" },
  "in-progress": { label: "In Progress", color: "#00d4ff" },
  completed:   { label: "Completed",   color: "#00ff9d" },
};

const PRIORITY_CFG = {
  high:   { label: "High",   color: "#ff6b6b" },
  medium: { label: "Medium", color: "#ffb800" },
  low:    { label: "Low",    color: "#64748b" },
};

/* ─── Small reusable pieces ───────────────────────────── */
function Badge({ label, color, sm }) {
  return (
    <span
      className={`mw-badge${sm ? " mw-badge--sm" : ""}`}
      style={{ "--badge-color": color }}
    >
      {label}
    </span>
  );
}

function Avatar({ participant, active, onClick }) {
  return (
    <button
      className={`mw-avatar${active ? " mw-avatar--active" : ""}`}
      style={{ "--av-color": participant.color }}
      onClick={onClick}
      type="button"
      title={participant.name}
      aria-label={`Filter by ${participant.name}`}
      aria-pressed={active}
    >
      {participant.avatar}
    </button>
  );
}

/* ─── Timeline entry row ──────────────────────────────── */
function TimelineEntry({ entry, selected, onClick }) {
  const cfg = TYPE_CFG[entry.type] ?? TYPE_CFG.discussion;
  const speaker = PARTICIPANT_MAP[entry.speaker];

  return (
    <button
      className={`mw-tl-entry mw-tl-entry--${entry.type}${selected ? " mw-tl-entry--selected" : ""}`}
      style={{ "--ec": cfg.color }}
      onClick={onClick}
      type="button"
      aria-pressed={selected}
    >
      <span className="mw-tl-time">{entry.timestamp}</span>
      <span className="mw-tl-dot" style={{ "--dc": cfg.color }} />
      <span className="mw-tl-body">
        <span className="mw-tl-title">{entry.title}</span>
        {speaker && (
          <span className="mw-tl-speaker" style={{ color: speaker.color }}>
            {speaker.name}
          </span>
        )}
      </span>
      <Badge label={cfg.label} color={cfg.color} sm />
    </button>
  );
}

/* ─── Task list row ───────────────────────────────────── */
function TaskRow({ task, active, onClick }) {
  const owner    = PARTICIPANT_MAP[task.owner];
  const status   = STATUS_CFG[task.status]   ?? STATUS_CFG.pending;
  const priority = PRIORITY_CFG[task.priority] ?? PRIORITY_CFG.medium;

  return (
    <button
      className={`mw-task-row${active ? " mw-task-row--active" : ""}`}
      onClick={onClick}
      type="button"
      aria-pressed={active}
    >
      <span className="mw-task-row__title">{task.title}</span>
      <span className="mw-task-row__meta">
        {owner && (
          <span className="mw-task-row__owner" style={{ color: owner.color }}>
            <span className="mw-task-row__av">{owner.avatar}</span>
            {owner.name}
          </span>
        )}
        <Badge label={priority.label} color={priority.color} sm />
        <Badge label={status.label}   color={status.color}   sm />
      </span>
    </button>
  );
}

/* ─── Detail panel: timeline entry ───────────────────── */
function EntryDetail({ entry }) {
  const cfg = TYPE_CFG[entry.type] ?? TYPE_CFG.discussion;
  const relatedTasks = MEETING.tasks.filter(
    (t) => t.relatedDecision === entry.id
  );

  return (
    <div className="mw-detail" key={entry.id}>
      {/* header stripe */}
      <div className="mw-detail__head" style={{ "--ec": cfg.color }}>
        <div className="mw-detail__head-meta">
          <span className="mw-detail__time">{entry.timestamp}</span>
          <Badge label={cfg.label} color={cfg.color} />
        </div>
        <h3 className="mw-detail__title">{entry.title}</h3>
      </div>

      <p className="mw-detail__summary">{entry.summary}</p>

      {entry.details && (
        <section className="mw-detail__section">
          <h4 className="mw-detail__sh">Full Notes</h4>
          <p className="mw-detail__prose">{entry.details}</p>
        </section>
      )}

      {entry.decision && (
        <section className="mw-detail__section mw-detail__decision-block">
          <h4 className="mw-detail__sh">Decision Record</h4>
          <dl className="mw-detail__dl">
            <dt>Outcome</dt>
            <dd style={{ color: "var(--mw-green)" }}>{entry.decision.outcome}</dd>

            {entry.decision.votes && (
              <>
                <dt>Vote</dt>
                <dd>{entry.decision.votes.for} for · {entry.decision.votes.against} against</dd>
              </>
            )}
            {entry.decision.budget && (
              <><dt>Budget</dt><dd>{entry.decision.budget}</dd></>
            )}
            {entry.decision.deadline && (
              <><dt>Date</dt><dd>{entry.decision.deadline}</dd></>
            )}
            {entry.decision.name && (
              <><dt>Name</dt><dd>"{entry.decision.name}"</dd></>
            )}
            {entry.decision.discount && (
              <><dt>Discount</dt><dd>{entry.decision.discount}</dd></>
            )}
            {entry.decision.minOrder && (
              <><dt>Min Order</dt><dd>{entry.decision.minOrder}</dd></>
            )}
            {entry.decision.effectiveDate && (
              <><dt>Effective</dt><dd>{entry.decision.effectiveDate}</dd></>
            )}
          </dl>
        </section>
      )}

      {entry.contributors?.length > 0 && (
        <section className="mw-detail__section">
          <h4 className="mw-detail__sh">Contributors</h4>
          <div className="mw-detail__contributors">
            {entry.contributors.map((id) => {
              const p = PARTICIPANT_MAP[id];
              if (!p) return null;
              return (
                <span
                  key={id}
                  className="mw-detail__chip"
                  style={{ "--av-color": p.color }}
                >
                  <span className="mw-detail__chip-av">{p.avatar}</span>
                  {p.name}
                </span>
              );
            })}
          </div>
        </section>
      )}

      {relatedTasks.length > 0 && (
        <section className="mw-detail__section">
          <h4 className="mw-detail__sh">Related Tasks</h4>
          {relatedTasks.map((t) => {
            const owner  = PARTICIPANT_MAP[t.owner];
            const status = STATUS_CFG[t.status] ?? STATUS_CFG.pending;
            return (
              <div key={t.id} className="mw-detail__related-task">
                <div className="mw-detail__rt-header">
                  <span className="mw-detail__rt-title">{t.title}</span>
                  <Badge label={status.label} color={status.color} sm />
                </div>
                {owner && (
                  <span className="mw-detail__rt-owner" style={{ color: owner.color }}>
                    ↳ {owner.name} · Due {t.dueDate}
                  </span>
                )}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}

/* ─── Detail panel: task ──────────────────────────────── */
function TaskDetail({ task }) {
  const owner    = PARTICIPANT_MAP[task.owner];
  const status   = STATUS_CFG[task.status]     ?? STATUS_CFG.pending;
  const priority = PRIORITY_CFG[task.priority] ?? PRIORITY_CFG.medium;

  return (
    <div className="mw-detail" key={task.id}>
      <div className="mw-detail__head" style={{ "--ec": "#00ff9d" }}>
        <div className="mw-detail__head-meta">
          <Badge label="Task"            color="#00ff9d" />
          <Badge label={priority.label}  color={priority.color} />
        </div>
        <h3 className="mw-detail__title">{task.title}</h3>
      </div>

      <p className="mw-detail__summary">{task.description}</p>

      <dl className="mw-detail__dl">
        {owner && (
          <><dt>Assigned to</dt><dd style={{ color: owner.color }}>{owner.name}</dd></>
        )}
        <dt>Status</dt>
        <dd style={{ color: status.color }}>{status.label}</dd>
        <dt>Due</dt>
        <dd>{task.dueDate}</dd>
        <dt>Priority</dt>
        <dd style={{ color: priority.color }}>{priority.label}</dd>
      </dl>
    </div>
  );
}

/* ─── Empty detail placeholder ────────────────────────── */
function EmptyDetail() {
  return (
    <div className="mw-detail-empty">
      <span className="mw-detail-empty__icon" aria-hidden="true">◈</span>
      <p>Select a timeline entry or task to view full details</p>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   Main MemoryWall component
   ═══════════════════════════════════════════════════════ */
export default function MemoryWall({ isOpen, onClose }) {
  const [filter, setFilter]         = useState("all");
  const [activePerson, setPerson]   = useState(null);
  const [selectedEntry, setEntry]   = useState(null);
  const [selectedTask, setTask]     = useState(null);
  const [search, setSearch]         = useState("");

  /* Reset selection when filter changes */
  useEffect(() => {
    setEntry(null);
    setTask(null);
  }, [filter, activePerson]);

  /* Close on Escape */
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, onClose]);

  const togglePerson = useCallback((id) => {
    setPerson((prev) => (prev === id ? null : id));
  }, []);

  const handleEntry = useCallback((entry) => {
    setEntry(entry);
    setTask(null);
  }, []);

  const handleTask = useCallback((task) => {
    setTask(task);
    setEntry(null);
  }, []);

  /* ── Filtered timeline ── */
  const filteredTimeline = useMemo(() => {
    let entries = MEETING.timeline;

    if (filter === "discussion" || filter === "decision") {
      entries = entries.filter((e) => e.type === filter);
    } else if (filter === "tasks") {
      entries = [];
    }

    if (activePerson) {
      entries = entries.filter((e) => e.contributors.includes(activePerson));
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      entries = entries.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.summary.toLowerCase().includes(q) ||
          (e.details ?? "").toLowerCase().includes(q)
      );
    }

    return entries;
  }, [filter, activePerson, search]);

  /* ── Filtered tasks ── */
  const filteredTasks = useMemo(() => {
    if (filter === "discussion" || filter === "decision") return [];
    let tasks = MEETING.tasks;

    if (activePerson) tasks = tasks.filter((t) => t.owner === activePerson);

    if (search.trim()) {
      const q = search.toLowerCase();
      tasks = tasks.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q)
      );
    }

    return tasks;
  }, [filter, activePerson, search]);

  const showTimeline = filter !== "tasks";
  const showTasks    = filter !== "discussion" && filter !== "decision";

  const decisionsCount   = MEETING.timeline.filter((e) => e.type === "decision").length;
  const discussionsCount = MEETING.timeline.filter((e) => e.type === "discussion").length;

  if (!isOpen) return null;

  return (
    <div
      className="mw-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Meeting Memory Wall"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="mw-panel">

        {/* ── Header ── */}
        <header className="mw-header">
          <div className="mw-header__left">
            <div className="mw-header__status-row">
              <span className="mw-status-dot mw-status-dot--completed" />
              <span className="mw-status-label">Completed</span>
              <span className="mw-sep">·</span>
              <span>{MEETING.date}</span>
              <span className="mw-sep">·</span>
              <span>{MEETING.time} – {MEETING.endTime}</span>
            </div>
            <h1 className="mw-header__title">{MEETING.title}</h1>
            <p className="mw-header__sub">{MEETING.subtitle}</p>
          </div>
          <button
            className="mw-close"
            onClick={onClose}
            type="button"
            aria-label="Close Meeting Memory Wall"
          >
            ✕
          </button>
        </header>

        {/* ── Participants ── */}
        <div className="mw-participants">
          <span className="mw-participants__label">Attendees</span>
          <div className="mw-participants__row">
            {MEETING.participants.map((p) => (
              <Avatar
                key={p.id}
                participant={p}
                active={activePerson === p.id}
                onClick={() => togglePerson(p.id)}
              />
            ))}
          </div>
          {activePerson && (
            <span className="mw-participants__active">
              Filtering: {PARTICIPANT_MAP[activePerson]?.name}
              <button
                className="mw-participants__clear"
                onClick={() => setPerson(null)}
                type="button"
                aria-label="Clear participant filter"
              >
                ×
              </button>
            </span>
          )}
        </div>

        {/* ── Controls: search + filter tabs ── */}
        <div className="mw-controls">
          <div className="mw-search" role="search">
            <span className="mw-search__icon" aria-hidden="true">⌕</span>
            <input
              className="mw-search__input"
              type="search"
              placeholder="Search meeting notes…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search meeting notes"
            />
            {search && (
              <button
                className="mw-search__clear"
                onClick={() => setSearch("")}
                type="button"
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>

          <nav className="mw-filter-tabs" role="tablist" aria-label="Filter view">
            {[
              { id: "all",        label: "All" },
              { id: "discussion", label: "Discussions" },
              { id: "decision",   label: "Decisions" },
              { id: "tasks",      label: "Tasks" },
            ].map(({ id, label }) => (
              <button
                key={id}
                className={`mw-tab${filter === id ? " mw-tab--active" : ""}`}
                onClick={() => setFilter(id)}
                role="tab"
                aria-selected={filter === id}
                type="button"
              >
                {label}
              </button>
            ))}
          </nav>
        </div>

        {/* ── Body: timeline + detail ── */}
        <div className="mw-body">
          {/* Left: scrollable list */}
          <div className="mw-list" aria-label="Meeting items">
            {/* Timeline entries */}
            {showTimeline && filteredTimeline.length === 0 && !showTasks && (
              <p className="mw-empty">No entries match your search.</p>
            )}

            {showTimeline && filteredTimeline.map((entry) => (
              <TimelineEntry
                key={entry.id}
                entry={entry}
                selected={selectedEntry?.id === entry.id}
                onClick={() => handleEntry(entry)}
              />
            ))}

            {/* Task rows */}
            {showTasks && filteredTasks.length > 0 && (
              <>
                {showTimeline && filteredTimeline.length > 0 && (
                  <div className="mw-list__divider">Action Items</div>
                )}
                {filteredTasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    active={selectedTask?.id === task.id}
                    onClick={() => handleTask(task)}
                  />
                ))}
              </>
            )}

            {showTasks &&
              filter === "tasks" &&
              filteredTasks.length === 0 && (
                <p className="mw-empty">No tasks match your search.</p>
              )}
          </div>

          {/* Right: detail panel */}
          <div className="mw-detail-col">
            {selectedTask  ? <TaskDetail  task={selectedTask}  /> :
             selectedEntry ? <EntryDetail entry={selectedEntry} /> :
                             <EmptyDetail />}
          </div>
        </div>

        {/* ── Footer ── */}
        <footer className="mw-footer">
          <span>{MEETING.participants.length} Attendees</span>
          <span className="mw-sep">·</span>
          <span>{decisionsCount} Decisions</span>
          <span className="mw-sep">·</span>
          <span>{discussionsCount} Discussions</span>
          <span className="mw-sep">·</span>
          <span>{MEETING.tasks.length} Tasks</span>
          <span className="mw-sep">·</span>
          <span>{MEETING.duration} min</span>
          <span className="mw-footer__loc">{MEETING.location}</span>
        </footer>
      </div>
    </div>
  );
}
