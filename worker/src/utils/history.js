import { MAX_HISTORY_TURNS } from '../config.js';

/**
 * Module-level in-memory conversation history store.
 *
 * Key:   `${role}:${conversationId}`
 * Value: Array of { role: 'user'|'assistant', content: string }
 *
 * PROTOTYPE LIMITATION: Resets on Worker cold start. For production,
 * replace with Cloudflare KV or Durable Objects for persistence across
 * instances and restarts.
 */
const MAX_CONVERSATIONS = 500;
const store = new Map();

/**
 * Retrieve conversation history for a role + conversation ID.
 * Returns a shallow copy so callers cannot mutate the stored array.
 */
export function getHistory(role, conversationId) {
  const existing = store.get(`${role}:${conversationId}`);
  return existing ? existing.map(msg => ({ ...msg })) : [];
}

/**
 * Append a user/assistant exchange and trim to MAX_HISTORY_TURNS.
 */
export function appendHistory(role, conversationId, userContent, assistantContent) {
  const key     = `${role}:${conversationId}`;
  const history = store.get(key) ?? [];

  history.push(
    { role: 'user',      content: userContent      },
    { role: 'assistant', content: assistantContent  },
  );

  // Keep only the most recent MAX_HISTORY_TURNS exchanges
  const maxMessages = MAX_HISTORY_TURNS * 2;
  if (history.length > maxMessages) {
    history.splice(0, history.length - maxMessages);
  }

  // Refresh insertion order and cap total tracked conversations
  if (store.has(key)) {
    store.delete(key);
  } else if (store.size >= MAX_CONVERSATIONS) {
    const oldestKey = store.keys().next().value;
    if (oldestKey !== undefined) store.delete(oldestKey);
  }

  store.set(key, history);
}

/**
 * Clear history for a specific conversation (useful for testing).
 */
export function clearHistory(role, conversationId) {
  store.delete(`${role}:${conversationId}`);
}
