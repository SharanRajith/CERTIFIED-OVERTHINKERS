import { DEFAULT_AI_MODEL } from '../config.js';
import { jsonResponse } from '../utils/validation.js';

/**
 * GET /health
 * Returns Worker readiness, active AI model name, and whether env.AI is bound.
 */
export function handleHealth(_request, env) {
  const model = (env.AI_MODEL || DEFAULT_AI_MODEL).trim();

  return jsonResponse({
    status: 'ok',
    service: 'rejoin-ai-worker',
    version: '2.0.0',
    environment: env.ENVIRONMENT || 'development',
    ai_model: model,
    ai_binding: Boolean(env.AI && typeof env.AI.run === 'function'),
    timestamp: new Date().toISOString(),
  });
}
