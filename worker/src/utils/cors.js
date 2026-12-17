import { LOCAL_ORIGINS } from '../config.js';

/**
 * Determine if the request origin is allowed.
 * ALLOWED_ORIGINS env var: comma-separated list, or * to allow all.
 */
function isAllowed(origin, env) {
  if (!origin) return true; // non-browser requests (curl, server-to-server)
  if (LOCAL_ORIGINS.includes(origin)) return true;

  const setting = (env.ALLOWED_ORIGINS || '').trim();
  if (!setting) return false;
  if (setting === '*') return true;

  return setting.split(',').map(s => s.trim()).includes(origin);
}

function corsHeaders(origin, env) {
  const allow = isAllowed(origin, env) ? origin || '*' : null;
  if (!allow) return {};
  return {
    'Access-Control-Allow-Origin':  allow,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age':       '86400',
    'Vary':                         'Origin',
  };
}

/** Handle OPTIONS preflight requests. */
export function handlePreflight(request, env) {
  const origin = request.headers.get('Origin') || '';
  if (!isAllowed(origin, env)) {
    return new Response('Forbidden', { status: 403 });
  }
  return new Response(null, {
    status: 204,
    headers: corsHeaders(origin, env),
  });
}

/** Add CORS headers to any existing Response. */
export function addCORS(response, request, env) {
  const origin = request.headers.get('Origin') || '';
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(corsHeaders(origin, env))) {
    headers.set(k, v);
  }
  return new Response(response.body, {
    status:     response.status,
    statusText: response.statusText,
    headers,
  });
}
