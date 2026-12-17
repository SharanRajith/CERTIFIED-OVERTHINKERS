import { handleChat } from './handlers/chat.js';
import { handleHealth } from './handlers/health.js';
import {
  handleMeetingAsk,
  handleMeetingSummarize,
  handleMeetingTranscript,
} from './handlers/meeting.js';
import { addCORS, handlePreflight } from './utils/cors.js';
import { errorResponse } from './utils/validation.js';

/**
 * Main Cloudflare Worker entrypoint and route dispatcher.
 */
export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return handlePreflight(request, env);
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    let response;

    try {
      if (path === '/health' || path === '/api/health') {
        if (request.method !== 'GET') {
          response = errorResponse(405, 'method_not_allowed', 'Use GET for /health.');
        } else {
          response = handleHealth(request, env);
        }
      } else if (path === '/api/chat') {
        if (request.method !== 'POST') {
          response = errorResponse(405, 'method_not_allowed', 'Use POST for /api/chat.');
        } else {
          response = await handleChat(request, env);
        }
      } else if (path === '/api/meeting/summarize') {
        if (request.method !== 'POST') {
          response = errorResponse(405, 'method_not_allowed', 'Use POST for /api/meeting/summarize.');
        } else {
          response = await handleMeetingSummarize(request, env);
        }
      } else if (path === '/api/meeting/ask') {
        if (request.method !== 'POST') {
          response = errorResponse(405, 'method_not_allowed', 'Use POST for /api/meeting/ask.');
        } else {
          response = await handleMeetingAsk(request, env);
        }
      } else if (path === '/api/meeting/transcript') {
        if (request.method !== 'POST') {
          response = errorResponse(405, 'method_not_allowed', 'Use POST for /api/meeting/transcript.');
        } else {
          response = await handleMeetingTranscript(request);
        }
      } else {
        response = errorResponse(404, 'not_found', `Route not found: ${request.method} ${path}`);
      }
    } catch {
      response = errorResponse(500, 'internal_error', 'An unexpected Worker error occurred.');
    }

    return addCORS(response, request, env);
  },
};
