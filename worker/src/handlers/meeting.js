import sampleMeeting from '../../knowledge/sam-meeting.json';
import {
  MAX_BATCH_SEGMENTS,
  MAX_TRANSCRIPT_CHARS,
  MAX_TRANSCRIPT_SEGMENTS,
} from '../config.js';
import { SAM_ASK_SYSTEM_PROMPT, SAM_SUMMARIZE_SYSTEM_PROMPT } from '../roles/prompts.js';
import { runWorkersAI } from '../utils/ai.js';
import {
  errorResponse,
  isNonEmptyString,
  isValidInterval,
  isValidSegment,
  jsonResponse,
  parseBody,
} from '../utils/validation.js';

const MAX_MEETINGS = 200;
const MAX_SEGMENTS_PER_MEETING = 500;

/**
 * In-memory transcript store keyed by meetingId.
 * Isolated per meetingId. Pre-seeds the sample meeting ID from sam-meeting.json.
 */
const meetingTranscriptStore = new Map();

function normalizeSegment(seg) {
  const normalized = {
    timestamp: seg.timestamp.trim(),
    speaker: seg.speaker.trim(),
    text: seg.text.trim(),
  };
  if (typeof seg.relativeMin === 'number' && Number.isFinite(seg.relativeMin)) {
    normalized.relativeMin = seg.relativeMin;
  }
  return normalized;
}

function getOrInitMeetingSegments(meetingId) {
  if (meetingTranscriptStore.has(meetingId)) {
    return meetingTranscriptStore.get(meetingId);
  }
  if (meetingId === sampleMeeting.meetingId && Array.isArray(sampleMeeting.transcript)) {
    const seeded = sampleMeeting.transcript.map(normalizeSegment);
    meetingTranscriptStore.set(meetingId, seeded);
    return seeded;
  }
  return [];
}

function setMeetingSegments(meetingId, segments) {
  if (meetingTranscriptStore.has(meetingId)) {
    meetingTranscriptStore.delete(meetingId);
  } else if (meetingTranscriptStore.size >= MAX_MEETINGS) {
    const oldestKey = meetingTranscriptStore.keys().next().value;
    if (oldestKey !== undefined) meetingTranscriptStore.delete(oldestKey);
  }
  meetingTranscriptStore.set(meetingId, segments.slice(-MAX_SEGMENTS_PER_MEETING));
}

/**
 * Parse timestamps like "10:40 AM", "2:15 PM", "10:40", "14:30", or ISO strings
 * into minutes since midnight. Returns null if unparseable.
 */
export function parseTimeToMinutes(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  // Check ISO date-time first (e.g. 2026-12-15T10:40:00Z)
  const isoMatch = trimmed.match(/T(\d{2}):(\d{2})(?::\d{2})?/);
  if (isoMatch) {
    const h = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return h * 60 + m;
    }
    return null;
  }

  const timeMatch = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
  if (!timeMatch) return null;

  let hours = Number(timeMatch[1]);
  const minutes = Number(timeMatch[2]);
  const meridiem = timeMatch[3] ? timeMatch[3].toUpperCase() : null;

  if (minutes < 0 || minutes > 59) return null;

  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    if (meridiem === 'AM') {
      hours = hours === 12 ? 0 : hours;
    } else {
      hours = hours === 12 ? 12 : hours + 12;
    }
  } else if (hours < 0 || hours > 23) {
    return null;
  }

  return hours * 60 + minutes;
}

function sortSegmentsChronologically(segments) {
  return segments
    .map((seg, idx) => ({ seg, idx }))
    .sort((a, b) => {
      if (typeof a.seg.relativeMin === 'number' && typeof b.seg.relativeMin === 'number') {
        if (a.seg.relativeMin !== b.seg.relativeMin) return a.seg.relativeMin - b.seg.relativeMin;
      }
      const minA = parseTimeToMinutes(a.seg.timestamp);
      const minB = parseTimeToMinutes(b.seg.timestamp);
      if (minA !== null && minB !== null && minA !== minB) {
        return minA - minB;
      }
      return a.idx - b.idx;
    })
    .map(entry => entry.seg);
}

function formatTranscriptForPrompt(segments) {
  return segments
    .map(seg => `[${seg.timestamp}] ${seg.speaker}: ${seg.text}`)
    .join('\n');
}

function parseIntervalOrError(missedInterval) {
  if (missedInterval === undefined || missedInterval === null) {
    return { interval: null };
  }
  if (!isValidInterval(missedInterval)) {
    return { errorResp: errorResponse(400, 'invalid_interval', 'missedInterval must contain non-empty "start" and "end" strings.') };
  }
  const startMin = parseTimeToMinutes(missedInterval.start);
  const endMin = parseTimeToMinutes(missedInterval.end);
  if (startMin === null || endMin === null) {
    return { errorResp: errorResponse(400, 'invalid_interval', 'missedInterval "start" and "end" must be valid time strings (e.g. "10:40", "10:40 AM").') };
  }
  if (startMin > endMin) {
    return { errorResp: errorResponse(400, 'invalid_interval', 'missedInterval "start" must not be later than "end".') };
  }
  return {
    interval: {
      start: missedInterval.start.trim(),
      end: missedInterval.end.trim(),
      startMin,
      endMin,
    },
  };
}

function checkTranscriptSize(segments, maxCount = MAX_TRANSCRIPT_SEGMENTS) {
  if (segments.length > maxCount) {
    return errorResponse(
      413,
      'transcript_too_large',
      `Transcript exceeds maximum of ${maxCount} segments per request.`,
    );
  }
  const totalChars = segments.reduce((sum, seg) => sum + seg.text.length, 0);
  if (totalChars > MAX_TRANSCRIPT_CHARS) {
    return errorResponse(
      413,
      'transcript_too_large',
      `Transcript exceeds maximum size of ${MAX_TRANSCRIPT_CHARS} characters.`,
    );
  }
  return null;
}

function resolveSegments(body, meetingId) {
  if (body.transcript !== undefined) {
    if (!Array.isArray(body.transcript) || !body.transcript.every(isValidSegment)) {
      return {
        errorResp: errorResponse(
          400,
          'invalid_transcript',
          'Field "transcript" must be an array of valid { timestamp, speaker, text } segments.',
        ),
      };
    }
    const normalized = body.transcript.map(normalizeSegment);
    const sizeErr = checkTranscriptSize(normalized, MAX_TRANSCRIPT_SEGMENTS);
    if (sizeErr) return { errorResp: sizeErr };
    return { segments: sortSegmentsChronologically(normalized) };
  }

  return { segments: sortSegmentsChronologically(getOrInitMeetingSegments(meetingId)) };
}

function filterByInterval(segments, interval) {
  if (!interval) return segments;
  return segments.filter(seg => {
    const mins = parseTimeToMinutes(seg.timestamp);
    if (mins === null) return false;
    return mins >= interval.startMin && mins <= interval.endMin;
  });
}

function parseSummarizeJSON(rawText) {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const startIdx = cleaned.indexOf('{');
  const endIdx = cleaned.lastIndexOf('}');
  const candidate = startIdx !== -1 && endIdx > startIdx ? cleaned.slice(startIdx, endIdx + 1) : cleaned;

  try {
    const parsed = JSON.parse(candidate);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Not a JSON object');
    }

    const summary = typeof parsed.summary === 'string' && parsed.summary.trim()
      ? parsed.summary.trim()
      : 'Summary generated from transcript.';

    const topics = Array.isArray(parsed.topics)
      ? parsed.topics.filter(t => typeof t === 'string' && t.trim()).map(t => t.trim())
      : [];

    const decisions = Array.isArray(parsed.decisions)
      ? parsed.decisions
          .map(d => {
            if (typeof d === 'string' && d.trim()) {
              return { title: d.trim(), details: d.trim(), timestamp: '' };
            }
            if (d && typeof d === 'object') {
              const title = typeof d.title === 'string' ? d.title.trim() : '';
              const details = typeof d.details === 'string' ? d.details.trim() : title;
              const timestamp = typeof d.timestamp === 'string' ? d.timestamp.trim() : '';
              if (title || details) {
                return { title: title || details, details: details || title, timestamp };
              }
            }
            return null;
          })
          .filter(Boolean)
      : [];

    const actionItems = Array.isArray(parsed.actionItems)
      ? parsed.actionItems
          .map(item => {
            if (typeof item === 'string' && item.trim()) {
              return { task: item.trim(), owner: 'Unassigned', dueDate: '' };
            }
            if (item && typeof item === 'object') {
              const task = typeof item.task === 'string' ? item.task.trim() : '';
              const rawOwner = typeof item.owner === 'string' ? item.owner.trim() : '';
              const owner = rawOwner || 'Unassigned';
              const dueDate = typeof item.dueDate === 'string' ? item.dueDate.trim() : '';
              if (task) {
                return { task, owner, dueDate };
              }
            }
            return null;
          })
          .filter(Boolean)
      : [];

    return { summary, topics, decisions, actionItems, structured: true };
  } catch {
    return {
      summary: rawText.trim(),
      topics: [],
      decisions: [],
      actionItems: [],
      structured: false,
    };
  }
}

/**
 * POST /api/meeting/transcript
 * Ingests one segment (`segment`) or multiple segments (`segments`) incrementally per meetingId.
 */
export async function handleMeetingTranscript(request) {
  const { body, parseError } = await parseBody(request);
  if (parseError) {
    return errorResponse(400, 'invalid_json', parseError);
  }

  if (!isNonEmptyString(body.meetingId, 128)) {
    return errorResponse(400, 'missing_meeting_id', 'Field "meetingId" must be a non-empty string.');
  }
  const meetingId = body.meetingId.trim();

  let incoming = [];
  if (body.segment !== undefined) {
    if (!isValidSegment(body.segment)) {
      return errorResponse(
        400,
        'invalid_segment',
        'Field "segment" must contain non-empty string fields: timestamp, speaker, text.',
      );
    }
    incoming = [normalizeSegment(body.segment)];
  } else if (body.segments !== undefined) {
    if (!Array.isArray(body.segments) || body.segments.length === 0 || !body.segments.every(isValidSegment)) {
      return errorResponse(
        400,
        'invalid_segments',
        'Field "segments" must be a non-empty array of valid { timestamp, speaker, text } segments.',
      );
    }
    incoming = body.segments.map(normalizeSegment);
    const sizeErr = checkTranscriptSize(incoming, MAX_BATCH_SEGMENTS);
    if (sizeErr) return sizeErr;
  } else {
    return errorResponse(
      400,
      'missing_segment',
      'Provide either "segment" or "segments" in the request body.',
    );
  }

  const existing = [...getOrInitMeetingSegments(meetingId)];
  const seen = new Set(existing.map(s => `${s.timestamp}|${s.speaker}|${s.text}`));
  let addedCount = 0;

  for (const seg of incoming) {
    const sig = `${seg.timestamp}|${seg.speaker}|${seg.text}`;
    if (!seen.has(sig)) {
      seen.add(sig);
      existing.push(seg);
      addedCount += 1;
    }
  }

  const sorted = sortSegmentsChronologically(existing);
  setMeetingSegments(meetingId, sorted);

  return jsonResponse({
    success: true,
    meetingId,
    addedCount,
    totalSegments: sorted.length,
    message: incoming.length === 1 ? 'Transcript segment accepted' : 'Transcript segments accepted',
  });
}

/**
 * POST /api/meeting/summarize
 * Generates a structured catch-up summary, topics, decisions, and action items
 * (with explicitly stated owners only) for a meeting or missedInterval.
 */
export async function handleMeetingSummarize(request, env) {
  const { body, parseError } = await parseBody(request);
  if (parseError) {
    return errorResponse(400, 'invalid_json', parseError);
  }

  if (!isNonEmptyString(body.meetingId, 128)) {
    return errorResponse(400, 'missing_meeting_id', 'Field "meetingId" must be a non-empty string.');
  }
  const meetingId = body.meetingId.trim();

  const { interval, errorResp: intervalErr } = parseIntervalOrError(body.missedInterval);
  if (intervalErr) return intervalErr;

  const { segments, errorResp: segErr } = resolveSegments(body, meetingId);
  if (segErr) return segErr;

  const totalSegments = segments.length;
  const publicInterval = interval ? { start: interval.start, end: interval.end } : null;

  if (totalSegments === 0) {
    return jsonResponse({
      success: true,
      meetingId,
      summary: 'No transcript content is available for this meeting yet.',
      topics: [],
      decisions: [],
      actionItems: [],
      missedInterval: publicInterval,
      segmentCount: 0,
      totalSegments: 0,
      empty: true,
    });
  }

  const filtered = filterByInterval(segments, interval);
  if (filtered.length === 0) {
    return jsonResponse({
      success: true,
      meetingId,
      summary: `No transcript content occurred during the missed interval (${interval.start} to ${interval.end}).`,
      topics: [],
      decisions: [],
      actionItems: [],
      missedInterval: publicInterval,
      segmentCount: 0,
      totalSegments,
      empty: true,
    });
  }

  const transcriptBlock = formatTranscriptForPrompt(filtered);
  const intervalNote = interval
    ? `Missed interval requested: ${interval.start} to ${interval.end}\n`
    : '';

  const messages = [
    { role: 'system', content: SAM_SUMMARIZE_SYSTEM_PROMPT },
    {
      role: 'user',
      content: `Meeting ID: ${meetingId}\n${intervalNote}Transcript segments (${filtered.length}):\n${transcriptBlock}`,
    },
  ];

  const { text, model, errorResp } = await runWorkersAI(env, messages, {
    maxTokens: 900,
    temperature: 0.2,
  });
  if (errorResp) return errorResp;

  const parsed = parseSummarizeJSON(text);

  return jsonResponse({
    success: true,
    meetingId,
    summary: parsed.summary,
    topics: parsed.topics,
    decisions: parsed.decisions,
    actionItems: parsed.actionItems,
    missedInterval: publicInterval,
    segmentCount: filtered.length,
    totalSegments,
    model,
  });
}

/**
 * POST /api/meeting/ask
 * Answers a participant's question grounded strictly in the meeting transcript.
 */
export async function handleMeetingAsk(request, env) {
  const { body, parseError } = await parseBody(request);
  if (parseError) {
    return errorResponse(400, 'invalid_json', parseError);
  }

  if (!isNonEmptyString(body.meetingId, 128)) {
    return errorResponse(400, 'missing_meeting_id', 'Field "meetingId" must be a non-empty string.');
  }
  const meetingId = body.meetingId.trim();

  if (!isNonEmptyString(body.question, 1000)) {
    return errorResponse(400, 'missing_question', 'Field "question" must be a non-empty string (max 1000 characters).');
  }
  const question = body.question.trim();

  const { interval, errorResp: intervalErr } = parseIntervalOrError(body.missedInterval);
  if (intervalErr) return intervalErr;

  const { segments, errorResp: segErr } = resolveSegments(body, meetingId);
  if (segErr) return segErr;

  const filtered = filterByInterval(segments, interval);
  if (filtered.length === 0) {
    return jsonResponse({
      success: true,
      meetingId,
      answer: interval
        ? `No transcript content was recorded between ${interval.start} and ${interval.end} for this meeting, so I cannot answer questions about that interval.`
        : 'No transcript content is available for this meeting yet, so I cannot answer questions about it.',
      grounded: false,
      segmentCount: 0,
    });
  }

  const transcriptBlock = formatTranscriptForPrompt(filtered);
  const messages = [
    { role: 'system', content: SAM_ASK_SYSTEM_PROMPT },
    {
      role: 'user',
      content: `Meeting ID: ${meetingId}\nTranscript (${filtered.length} segments):\n${transcriptBlock}\n\nQuestion: ${question}`,
    },
  ];

  const { text, model, errorResp } = await runWorkersAI(env, messages, {
    maxTokens: 600,
    temperature: 0.2,
  });
  if (errorResp) return errorResp;

  return jsonResponse({
    success: true,
    meetingId,
    answer: text,
    grounded: true,
    segmentCount: filtered.length,
    model,
  });
}
