import { AI_TEMPERATURE, AI_TIMEOUT_MS, DEFAULT_AI_MODEL, MAX_TOKENS } from '../config.js';
import { errorResponse } from './validation.js';

/**
 * Extract assistant text from Workers AI responses across model families.
 */
function extractResponseText(result) {
  if (typeof result === 'string') return result.trim();
  if (!result || typeof result !== 'object') return '';

  if (typeof result.response === 'string') {
    return result.response.trim();
  }
  const choiceText = result?.choices?.[0]?.message?.content;
  if (typeof choiceText === 'string') {
    return choiceText.trim();
  }
  return '';
}

/**
 * Classify Workers AI failures into safe, structured HTTP error responses.
 */
export function mapAIErrorResponse(err) {
  const status = Number(err?.status || err?.statusCode || 0);
  const rawMessage = String(err?.message || '').toLowerCase();

  const isRateLimit =
    status === 429 ||
    rawMessage.includes('429') ||
    rawMessage.includes('rate limit') ||
    rawMessage.includes('too many requests') ||
    rawMessage.includes('neuron') ||
    rawMessage.includes('quota');

  if (isRateLimit) {
    const resp = errorResponse(
      429,
      'rate_limited',
      'Workers AI rate limit or daily neuron quota reached. Please try again shortly.',
    );
    const headers = new Headers(resp.headers);
    headers.set('Retry-After', '30');
    return new Response(resp.body, { status: 429, headers });
  }

  const isTimeout =
    err?.name === 'AbortError' ||
    err?.name === 'TimeoutError' ||
    status === 504 ||
    rawMessage.includes('timeout') ||
    rawMessage.includes('timed out');

  if (isTimeout) {
    return errorResponse(
      504,
      'ai_timeout',
      'Workers AI request timed out. Please retry shortly.',
    );
  }

  return errorResponse(
    503,
    'ai_unavailable',
    'AI model temporarily unavailable. Please retry or use the local fallback.',
  );
}

function runWithTimeout(promise, timeoutMs) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      const err = new Error(`Workers AI request timed out after ${timeoutMs}ms`);
      err.name = 'TimeoutError';
      reject(err);
    }, timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timerId);
  });
}

/**
 * Invoke Cloudflare Workers AI using env.AI.run().
 * Returns { text, model } or { errorResp }.
 */
export async function runWorkersAI(env, messages, options = {}) {
  if (!env?.AI || typeof env.AI.run !== 'function') {
    return {
      errorResp: errorResponse(
        503,
        'ai_unavailable',
        'Cloudflare Workers AI binding (env.AI) is not configured.',
      ),
    };
  }

  const model = (env.AI_MODEL || DEFAULT_AI_MODEL).trim();
  const payload = {
    messages,
    max_tokens: options.maxTokens ?? MAX_TOKENS,
    temperature: options.temperature ?? AI_TEMPERATURE,
  };
  const timeoutMs = options.timeoutMs ?? AI_TIMEOUT_MS;

  try {
    const result = await runWithTimeout(env.AI.run(model, payload), timeoutMs);
    const text = extractResponseText(result);
    if (!text) {
      return {
        errorResp: errorResponse(
          502,
          'ai_empty_response',
          'AI model returned an empty response.',
        ),
      };
    }
    return { text, model };
  } catch (err) {
    return { errorResp: mapAIErrorResponse(err) };
  }
}
