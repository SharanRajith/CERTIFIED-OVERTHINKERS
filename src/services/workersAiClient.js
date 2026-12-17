/**
 * Client helper for calling the server-side Cloudflare Workers AI endpoint (/api/ai/chat).
 * Falls back cleanly to local station/KB responses when no backend proxy is available.
 */
export async function queryWorkersAI({ stationId, query, history = [] }) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stationId, query, history }),
      signal: controller.signal,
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
  } finally {
    clearTimeout(timeoutId);
  }
}
