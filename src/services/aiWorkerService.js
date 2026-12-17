/**
 * aiWorkerService.js — RE:JOIN AI · Dunder Mifflinverse
 *
 * Integration-ready frontend client for the local/Cloudflare Worker AI backend
 * (Person 03 -> Person 04 handoff).
 *
 * Features:
 * - Configurable API base URL (VITE_WORKER_URL / VITE_API_BASE_URL / override)
 * - No secrets or API keys in frontend code
 * - Automatic retry for transient network / 503 / 504 failures
 * - Structured error objects for UI loading, error, and retry states
 * - Automatic fallback to Checkpoint 1 sample engines (processQuery, askAI, MISSED_SUMMARY, MEETING)
 * - Explicit `source` ('live' | 'demo-fallback') and `isDemo` flags on every response
 */

import { MEETING } from "../data/meetingData.js";
import { JIM_SCENARIO, MISSED_SUMMARY, askAI } from "../data/rejoinData.js";
import { OFFICE_ROOMS, processQuery } from "./receptionistService.js";

const DEFAULT_BASE_URL = "http://localhost:8787";
const DEFAULT_TIMEOUT_MS = 15000;
const RETRYABLE_STATUSES = new Set([502, 503, 504]);

/**
 * Resolve the Worker base URL from Vite env or fallback to local wrangler dev.
 */
export function getWorkerBaseUrl(overrideUrl) {
  if (typeof overrideUrl === "string" && overrideUrl.trim()) {
    return overrideUrl.trim().replace(/\/+$/, "");
  }
  const envUrl =
    (typeof import.meta !== "undefined" &&
      import.meta.env &&
      (import.meta.env.VITE_WORKER_URL || import.meta.env.VITE_API_BASE_URL)) ||
    "";
  return (String(envUrl).trim() || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

function normalizeError(status, code, message) {
  const retryable = status === 0 || status === 429 || RETRYABLE_STATUSES.has(status);
  return {
    status,
    code: code || "worker_error",
    message: message || "Unable to reach AI backend.",
    retryable,
  };
}

async function requestJSON(path, { method = "GET", body, baseUrl, signal, timeoutMs = DEFAULT_TIMEOUT_MS, retries = 1 } = {}) {
  const url = `${getWorkerBaseUrl(baseUrl)}${path}`;
  let lastError = null;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const onAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) {
        return { ok: false, error: normalizeError(0, "aborted", "Request was cancelled.") };
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }
    const timerId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method,
        headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      let data = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (response.ok && data && data.success !== false) {
        return { ok: true, status: response.status, data };
      }

      const err = normalizeError(
        response.status,
        data?.error || `http_${response.status}`,
        data?.message || `Worker returned HTTP ${response.status}`,
      );
      lastError = err;

      // Retry only transient 502/503/504 (never retry 4xx validation or 429 rate-limit)
      if (!RETRYABLE_STATUSES.has(response.status) || attempt >= retries) {
        return { ok: false, error: err };
      }
    } catch (err) {
      const isTimeout = err?.name === "AbortError";
      lastError = normalizeError(
        0,
        isTimeout ? "network_timeout" : "network_error",
        isTimeout ? "Request timed out while contacting AI backend." : (err?.message || "Network error contacting AI backend."),
      );
      if (signal?.aborted || attempt >= retries) {
        return { ok: false, error: lastError };
      }
    } finally {
      clearTimeout(timerId);
      if (signal) signal.removeEventListener("abort", onAbort);
    }
  }

  return { ok: false, error: lastError || normalizeError(0, "unknown_error", "Unknown error") };
}

/**
 * Best-effort room match for Receptionist navigation buttons when live Alex replies.
 */
function inferNavigateTo(query, reply) {
  const combined = `${query || ""} ${reply || ""}`.toLowerCase();
  for (const room of OFFICE_ROOMS) {
    if (combined.includes(room.name.toLowerCase()) || combined.includes(room.id.replace("-", " "))) {
      return room.id;
    }
  }
  return null;
}

/**
 * Check Worker readiness (`GET /health`).
 */
export async function checkWorkerHealth({ baseUrl, signal } = {}) {
  const res = await requestJSON("/health", { method: "GET", baseUrl, signal, retries: 0 });
  if (!res.ok) {
    return {
      ok: false,
      source: "offline",
      isDemo: true,
      aiBinding: false,
      model: null,
      error: res.error,
    };
  }
  return {
    ok: true,
    source: "live",
    isDemo: false,
    aiBinding: Boolean(res.data.ai_binding),
    model: res.data.ai_model || null,
    environment: res.data.environment || "development",
    data: res.data,
    error: null,
  };
}

/**
 * Send a message to an AI colleague (`alex`, `maya`, `ryan`, `zara`) via `POST /api/chat`.
 *
 * Returns a consistent object with `source: 'live' | 'demo-fallback'` and `isDemo`.
 * When `fallbackOnError` is true and `role === 'alex'`, falls back to `processQuery()`.
 */
export async function chatWithColleague({
  role = "alex",
  message,
  conversationId,
  baseUrl,
  signal,
  retries = 1,
  fallbackOnError = true,
} = {}) {
  const trimmed = typeof message === "string" ? message.trim() : "";
  if (!trimmed) {
    return {
      ok: false,
      source: "validation",
      isDemo: false,
      fallbackUsed: false,
      role,
      answer: "",
      reply: "",
      conversationId: conversationId || null,
      error: normalizeError(400, "missing_message", "Please enter a message."),
    };
  }

  const res = await requestJSON("/api/chat", {
    method: "POST",
    body: { role, message: trimmed, conversationId },
    baseUrl,
    signal,
    retries,
  });

  if (res.ok) {
    const reply = res.data.reply || "";
    return {
      ok: true,
      source: "live",
      isDemo: false,
      fallbackUsed: false,
      role: res.data.role || role,
      reply,
      answer: reply,
      navigateTo: role === "alex" ? inferNavigateTo(trimmed, reply) : null,
      conversationId: res.data.conversationId,
      historyTurns: res.data.historyTurns ?? 0,
      model: res.data.model || null,
      error: null,
    };
  }

  if (fallbackOnError && role === "alex") {
    const local = processQuery(trimmed);
    return {
      ok: false,
      source: "demo-fallback",
      isDemo: true,
      fallbackUsed: true,
      role,
      reply: local.answer,
      answer: local.answer,
      navigateTo: local.navigateTo ?? null,
      conversationId: conversationId || null,
      historyTurns: 0,
      model: null,
      error: res.error,
    };
  }

  return {
    ok: false,
    source: "error",
    isDemo: false,
    fallbackUsed: false,
    role,
    reply: "",
    answer: "",
    navigateTo: null,
    conversationId: conversationId || null,
    historyTurns: 0,
    model: null,
    error: res.error,
  };
}

/**
 * Convenience wrapper matching Receptionist.jsx's `processQuery()` shape:
 * Promise<{ answer, navigateTo, source, isDemo, conversationId, error }>
 */
export function askReceptionist(query, options = {}) {
  return chatWithColleague({
    role: "alex",
    message: query,
    ...options,
  });
}

/**
 * Fetch a missed-interval catch-up summary from Sam (`POST /api/meeting/summarize`),
 * with optional fallback to Checkpoint 1 `MISSED_SUMMARY` / `MEETING.summary`.
 */
export async function summarizeMeeting({
  meetingId = MEETING.id,
  missedInterval = { start: JIM_SCENARIO.disconnectedAt, end: MEETING.endTime },
  transcript,
  baseUrl,
  signal,
  retries = 1,
  fallbackOnError = true,
} = {}) {
  const payload = { meetingId };
  if (missedInterval !== undefined) payload.missedInterval = missedInterval;
  if (transcript !== undefined) payload.transcript = transcript;

  const res = await requestJSON("/api/meeting/summarize", {
    method: "POST",
    body: payload,
    baseUrl,
    signal,
    retries,
  });

  if (res.ok) {
    return {
      ok: true,
      source: "live",
      isDemo: false,
      fallbackUsed: false,
      meetingId: res.data.meetingId,
      summary: res.data.summary,
      topics: res.data.topics || [],
      decisions: res.data.decisions || [],
      actionItems: res.data.actionItems || [],
      missedInterval: res.data.missedInterval ?? null,
      segmentCount: res.data.segmentCount ?? 0,
      totalSegments: res.data.totalSegments ?? 0,
      empty: Boolean(res.data.empty),
      model: res.data.model || null,
      error: null,
    };
  }

  if (fallbackOnError) {
    return {
      ok: false,
      source: "demo-fallback",
      isDemo: true,
      fallbackUsed: true,
      meetingId,
      summary: MISSED_SUMMARY.detailed,
      topics: MISSED_SUMMARY.keyPoints,
      decisions: MEETING.timeline
        .filter((e) => e.type === "decision" && (!missedInterval || e.relativeMin >= JIM_SCENARIO.disconnectedMin))
        .map((d) => ({ title: d.title, details: d.summary, timestamp: d.timestamp })),
      actionItems: MEETING.tasks.map((t) => ({
        task: t.title,
        owner: t.owner,
        dueDate: t.dueDate,
      })),
      missedInterval: missedInterval ?? null,
      segmentCount: 0,
      totalSegments: 0,
      empty: false,
      model: null,
      error: res.error,
    };
  }

  return {
    ok: false,
    source: "error",
    isDemo: false,
    fallbackUsed: false,
    meetingId,
    summary: "",
    topics: [],
    decisions: [],
    actionItems: [],
    error: res.error,
  };
}

/**
 * Ask Sam a question about the meeting (`POST /api/meeting/ask`),
 * with optional fallback to Checkpoint 1 `askAI()`.
 */
export async function askMeeting({
  meetingId = MEETING.id,
  question,
  missedInterval,
  transcript,
  baseUrl,
  signal,
  retries = 1,
  fallbackOnError = true,
} = {}) {
  const trimmed = typeof question === "string" ? question.trim() : "";
  if (!trimmed) {
    return {
      ok: false,
      source: "validation",
      isDemo: false,
      fallbackUsed: false,
      meetingId,
      answer: "",
      grounded: false,
      error: normalizeError(400, "missing_question", "Please enter a question."),
    };
  }

  const payload = { meetingId, question: trimmed };
  if (missedInterval !== undefined) payload.missedInterval = missedInterval;
  if (transcript !== undefined) payload.transcript = transcript;

  const res = await requestJSON("/api/meeting/ask", {
    method: "POST",
    body: payload,
    baseUrl,
    signal,
    retries,
  });

  if (res.ok) {
    return {
      ok: true,
      source: "live",
      isDemo: false,
      fallbackUsed: false,
      meetingId: res.data.meetingId,
      answer: res.data.answer,
      grounded: Boolean(res.data.grounded),
      segmentCount: res.data.segmentCount ?? 0,
      model: res.data.model || null,
      error: null,
    };
  }

  if (fallbackOnError) {
    const local = askAI(trimmed);
    return {
      ok: false,
      source: "demo-fallback",
      isDemo: true,
      fallbackUsed: true,
      meetingId,
      answer: local.answer,
      grounded: false,
      segmentCount: 0,
      model: null,
      error: res.error,
    };
  }

  return {
    ok: false,
    source: "error",
    isDemo: false,
    fallbackUsed: false,
    meetingId,
    answer: "",
    grounded: false,
    error: res.error,
  };
}

/**
 * Push one or more incremental transcript segments to Sam (`POST /api/meeting/transcript`).
 */
export async function pushTranscriptSegments({
  meetingId = MEETING.id,
  segment,
  segments,
  baseUrl,
  signal,
} = {}) {
  const payload = segment ? { meetingId, segment } : { meetingId, segments };
  const res = await requestJSON("/api/meeting/transcript", {
    method: "POST",
    body: payload,
    baseUrl,
    signal,
    retries: 1,
  });

  if (res.ok) {
    return {
      ok: true,
      source: "live",
      isDemo: false,
      meetingId: res.data.meetingId,
      addedCount: res.data.addedCount,
      totalSegments: res.data.totalSegments,
      message: res.data.message,
      error: null,
    };
  }

  return {
    ok: false,
    source: "error",
    isDemo: false,
    meetingId,
    addedCount: 0,
    totalSegments: 0,
    error: res.error,
  };
}

/**
 * Fetch MemoryWall-ready summary, topics, decisions, and action items for the full meeting,
 * falling back cleanly to Checkpoint 1 `MEETING` data when live AI is unavailable.
 */
export async function getMemoryWallIntelligence({
  meetingId = MEETING.id,
  baseUrl,
  signal,
} = {}) {
  const result = await summarizeMeeting({
    meetingId,
    missedInterval: null,
    baseUrl,
    signal,
    fallbackOnError: true,
  });

  if (result.source === "live") {
    return result;
  }

  return {
    ...result,
    summary: MEETING.summary.detailed,
    topics: MEETING.summary.keyPoints,
    decisions: MEETING.timeline
      .filter((e) => e.type === "decision")
      .map((d) => ({ title: d.title, details: d.summary, timestamp: d.timestamp })),
    actionItems: MEETING.tasks.map((t) => ({
      task: t.title,
      owner: t.owner,
      dueDate: t.dueDate,
    })),
  };
}
