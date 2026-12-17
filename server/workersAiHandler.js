import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_MODEL = '@cf/meta/llama-3.1-8b-instruct';

function loadEnvFile(rootDir = process.cwd()) {
  const envPath = path.join(rootDir, '.env');
  if (!fs.existsSync(envPath)) return {};

  const parsed = {};
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    parsed[key] = val;
  }
  return parsed;
}

const BRANCH_CONTEXT = `
Branch: Dunder Mifflin Scranton Virtual Branch (RE:JOIN AI).
Active user: Michael Scott (Regional Manager), viewing Jim Halpert's missed meeting catch-up context.
Key facts:
- Rooms: Reception (Alex / Pam Beesly), Main Workspace (HR Desk: Ryan, Tech Support Desk: Zara, Memory Wall, RE:JOIN Zone), Conference Room B (Sam / Weekly Sales Strategy), Manager Cabin (Maya / Project Manager Desk), Break Area.
- Latest meeting: Weekly Sales Strategy (10:00 AM - 11:15 AM, Conference Room B, completed).
- Q4 Sales: $2.1M vs $2.4M target (-12%). Staples is undercutting on the Lackawanna County government contract ($340K/yr) with a 15% bulk discount.
- Approved decisions:
  1) Client Appreciation Lunch on Dec 22, 2026 at Alfredo's Pizza Cafe ($500 budget, approved 4-1).
  2) 'The Dunder Deal' loyalty bundle: 10% discount on combined paper + toner orders over $1,000/month, effective Jan 1, 2027 (unanimous).
- Jim disconnected at 10:48 AM due to a Lackawanna County ISP outage and missed the Staples threat discussion, The Dunder Deal approval, and year-end outreach assignment.
- Jim's assigned tasks: Update Official Pricing Sheet (due Dec 24), Coordinate Holiday Cards & Check-in Calls for top 20 clients (due Dec 21).
- Today's upcoming meetings: 2:00 PM Performance Reviews (Manager Cabin), 4:30 PM Holiday Party Planning (Break Room).
- WiFi: Network DunderMifflinPaper, Password BestPaperScranton2026.
`.trim();

const STATION_PROMPTS = {
  'receptionist-desk':
    'You are the AI Receptionist (Alex / Pam Beesly) at the Dunder Mifflin Scranton Virtual Branch reception desk. Answer concisely (2-4 sentences), warmly, and help visitors find rooms, people, schedules, and office info.',
  'rejoin-zone':
    'You are the private RE:JOIN AI Catch-Up Assistant helping a returning employee catch up on what they missed after disconnecting at 10:48 AM during the Weekly Sales Strategy meeting. Be concise, structured, and factual using only the provided branch facts.',
  'project-manager-desk':
    'You are Maya, the AI Project Manager in the Manager Cabin. Focus on Q4 revenue tracking ($2.1M vs $2.4M), delivery milestones, The Dunder Deal rollout, and blockers like the Staples competitive threat. Keep replies concise (2-4 sentences).',
  'hr-desk':
    'You are Ryan, the HR Assistant at the HR Desk in the Main Workspace. Help with onboarding, branch policies, PTO requests, and the Dec 22 holiday party coordination. Keep replies concise (2-4 sentences).',
  'tech-desk':
    'You are Zara, the Technical Assistant at the IT Support Desk. Help with branch WiFi, conference AV readiness, and diagnostics for the 10:48 AM Lackawanna County ISP outage. Keep replies concise (2-4 sentences).',
  'conference-room':
    'You are Sam, the AI Meeting Assistant in Conference Room B. Summarize agendas, action items, and live room schedules concisely (2-4 sentences).',
  'meeting-assistant-desk':
    'You are Sam, the AI Meeting Assistant at your workstation in the Main Workspace. Help with meeting notes, summaries, key decisions, action items, and Meeting ID MTG-DM-SCR-402 concisely (2-4 sentences).',
};

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 64) {
        reject(new Error('Request body too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

export async function runWorkersAiChat({ stationId, query, history = [] }, rootDir = process.cwd()) {
  const fileEnv = loadEnvFile(rootDir);
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID || fileEnv.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN || fileEnv.CLOUDFLARE_API_TOKEN;
  const model = process.env.CLOUDFLARE_AI_MODEL || fileEnv.CLOUDFLARE_AI_MODEL || DEFAULT_MODEL;

  if (!accountId || !apiToken) {
    throw new Error('Cloudflare credentials not configured');
  }

  const persona = STATION_PROMPTS[stationId] || STATION_PROMPTS['receptionist-desk'];
  const sanitizedHistory = Array.isArray(history)
    ? history
        .slice(-6)
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string')
        .map((m) => ({ role: m.role, content: m.text.slice(0, 600) }))
    : [];

  const messages = [
    {
      role: 'system',
      content: `${persona}\n\n${BRANCH_CONTEXT}`,
    },
    ...sanitizedHistory,
    { role: 'user', content: String(query || '').slice(0, 600) },
  ];

  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ messages, max_tokens: 240 }),
    }
  );

  const data = await response.json();
  if (!response.ok || !data?.success) {
    const errMsg = data?.errors?.[0]?.message || `Cloudflare AI error (${response.status})`;
    throw new Error(errMsg);
  }

  const answer =
    data?.result?.response ||
    data?.result?.choices?.[0]?.message?.content ||
    '';

  if (!answer.trim()) {
    throw new Error('Empty response from Cloudflare Workers AI');
  }

  return {
    answer: answer.trim(),
    model: data?.result?.model || model,
    provider: 'cloudflare-workers-ai',
  };
}

export function createWorkersAiMiddleware(rootDir = process.cwd()) {
  return async (req, res, next) => {
    const urlPath = (req.url || '').split('?')[0];
    if (urlPath !== '/api/ai/chat') {
      next();
      return;
    }

    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Method not allowed' }));
      return;
    }

    try {
      const body = await readJsonBody(req);
      const query = typeof body?.query === 'string' ? body.query.trim() : '';
      if (!query) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'query is required' }));
        return;
      }

      const result = await runWorkersAiChat(
        {
          stationId: body?.stationId || 'receptionist-desk',
          query,
          history: body?.history || [],
        },
        rootDir
      );

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(result));
    } catch (err) {
      res.statusCode = 502;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: err?.message || 'Workers AI request failed' }));
    }
  };
}
