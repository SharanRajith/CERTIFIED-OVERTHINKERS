import { MAX_HISTORY_TURNS, VALID_ROLES } from '../config.js';
import { buildRoleSystemPrompt } from '../roles/prompts.js';
import { runWorkersAI } from '../utils/ai.js';
import { appendHistory, getHistory } from '../utils/history.js';
import { errorResponse, isNonEmptyString, jsonResponse, parseBody } from '../utils/validation.js';

/**
 * POST /api/chat
 * Handles conversational queries for Alex, Maya, Ryan, and Zara with
 * bounded per-(role, conversationId) history.
 */
export async function handleChat(request, env) {
  const { body, parseError } = await parseBody(request);
  if (parseError) {
    return errorResponse(400, 'invalid_json', parseError);
  }

  const role = typeof body.role === 'string' ? body.role.trim().toLowerCase() : '';
  if (!role) {
    return errorResponse(400, 'missing_role', 'Field "role" is required.');
  }
  if (!VALID_ROLES.includes(role)) {
    return errorResponse(
      400,
      'invalid_role',
      `Invalid role "${role}". Supported chat roles: ${VALID_ROLES.join(', ')}. Use /api/meeting/* for Sam.`,
    );
  }

  if (!isNonEmptyString(body.message, 2000)) {
    return errorResponse(
      400,
      'missing_message',
      'Field "message" must be a non-empty string (max 2000 characters).',
    );
  }

  let conversationId;
  if (body.conversationId === undefined || body.conversationId === null || body.conversationId === '') {
    conversationId = crypto.randomUUID();
  } else if (isNonEmptyString(body.conversationId, 128)) {
    conversationId = body.conversationId.trim();
  } else {
    return errorResponse(
      400,
      'invalid_conversation_id',
      'Field "conversationId" must be a non-empty string (max 128 characters).',
    );
  }

  const userMessage = body.message.trim();
  const systemPrompt = buildRoleSystemPrompt(role);
  const history = getHistory(role, conversationId);

  const messages = [
    { role: 'system', content: systemPrompt },
    ...history,
    { role: 'user', content: userMessage },
  ];

  const { text, model, errorResp } = await runWorkersAI(env, messages);
  if (errorResp) {
    return errorResp;
  }

  appendHistory(role, conversationId, userMessage, text);

  return jsonResponse({
    success: true,
    role,
    reply: text,
    conversationId,
    historyTurns: Math.min(getHistory(role, conversationId).length / 2, MAX_HISTORY_TURNS),
    model,
  });
}
