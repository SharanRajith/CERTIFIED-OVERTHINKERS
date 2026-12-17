/**
 * Unified AI client for all 5 RE:JOIN AI assistants (Alex, Maya, Ryan, Zara, Sam)
 * and RE:JOIN Zone catch-up queries.
 *
 * 1. Primary: Vite /api/ai/chat middleware (server/workersAiHandler.js).
 * 2. Secondary: Member 3 Cloudflare Worker backend (src/services/aiWorkerService.js)
 *    for /api/chat and /api/meeting/ask when Worker is running on VITE_WORKER_URL / :8787.
 * 3. If both live AI backends are offline, throws so callers invoke their local KB fallback.
 */
import { askMeeting, chatWithColleague } from './aiWorkerService';

const WORKER_ROLE_BY_STATION = {
  'receptionist-desk': 'alex',
  'project-manager-desk': 'maya',
  'hr-desk': 'ryan',
  'tech-desk': 'zara',
};

async function queryViteMiddleware({ stationId, query, history, signal }) {
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ stationId, query, history }),
    signal,
  });
  if (!res.ok) {
    throw new Error(`Workers AI endpoint returned ${res.status}`);
  }
  const data = await res.json();
  if (!data?.answer) {
    throw new Error('Workers AI returned an empty answer');
  }
  return {
    answer: data.answer,
    model: data.model || null,
    provider: data.provider || 'cloudflare-workers-ai',
  };
}

async function queryMember3Worker({ stationId, query, signal }) {
  const role = WORKER_ROLE_BY_STATION[stationId];
  if (role) {
    const res = await chatWithColleague({
      role,
      message: query,
      signal,
      retries: 0,
      fallbackOnError: false,
    });
    if (res.ok && res.answer) {
      return {
        answer: res.answer,
        model: res.model || null,
        provider: 'rejoin-ai-worker',
      };
    }
    throw new Error(res.error?.message || 'Colleague Worker unavailable');
  }

  // Sam / Conference Room / RE:JOIN Zone use Worker meeting intelligence
  const res = await askMeeting({
    question: query,
    signal,
    retries: 0,
    fallbackOnError: false,
  });
  if (res.ok && res.answer) {
    return {
      answer: res.answer,
      model: res.model || null,
      provider: 'rejoin-ai-worker',
    };
  }
  throw new Error(res.error?.message || 'Meeting Worker unavailable');
}

export async function queryWorkersAI({ stationId, query, history = [] }) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  try {
    try {
      return await queryViteMiddleware({
        stationId,
        query,
        history,
        signal: controller.signal,
      });
    } catch {
      return await queryMember3Worker({
        stationId,
        query,
        signal: controller.signal,
      });
    }
  } finally {
    clearTimeout(timeoutId);
  }
}
