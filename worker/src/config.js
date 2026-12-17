// Central constants for the RE:JOIN AI Worker.
// Override AI_MODEL via wrangler.toml [vars] or Cloudflare dashboard.

export const DEFAULT_AI_MODEL = '@cf/meta/llama-3.1-8b-instruct';

export const MAX_HISTORY_TURNS       = 5;     // 5 user + 5 assistant = 10 messages per conversation
export const MAX_TOKENS              = 600;
export const AI_TEMPERATURE          = 0.3;   // Lower = more factual, less creative
export const AI_TIMEOUT_MS           = 25000; // Fail cleanly before Worker timeout

export const MAX_TRANSCRIPT_SEGMENTS = 200;   // Max segments accepted per summarize/ask request
export const MAX_BATCH_SEGMENTS      = 100;   // Max segments per /api/meeting/transcript call
export const MAX_TRANSCRIPT_CHARS    = 50000; // Max total text characters across segments

export const VALID_ROLES   = ['alex', 'maya', 'ryan', 'zara'];
export const MEETING_ROLES = ['sam'];

// Local origins always allowed regardless of ALLOWED_ORIGINS env var
export const LOCAL_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:3001',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:3001',
];
