import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const workerRoot = path.resolve(__dirname, '..');
const bundleOutDir = path.join(workerRoot, '.wrangler', 'test-bundle');
const bundleEntry = path.join(bundleOutDir, 'index.js');

// Always build a fresh Wrangler bundle so tests exercise the exact deployable artifact.
execSync(`npx wrangler deploy --dry-run --outdir "${bundleOutDir}"`, {
  cwd: workerRoot,
  stdio: 'pipe',
});
assert.ok(existsSync(bundleEntry), 'Expected Wrangler dry-run bundle to exist');

const workerModule = await import(pathToFileURL(bundleEntry).href);
const worker = workerModule.default;

function createMockAI(handler) {
  const calls = [];
  return {
    calls,
    async run(model, payload) {
      calls.push({ model, payload });
      return handler(model, payload, calls.length);
    },
  };
}

function makeEnv(aiHandler, overrides = {}) {
  const ai = typeof aiHandler === 'function' ? createMockAI(aiHandler) : aiHandler;
  return {
    ENVIRONMENT: 'test',
    ALLOWED_ORIGINS: '*',
    AI_MODEL: '@cf/meta/llama-3.1-8b-instruct',
    AI: ai,
    ...overrides,
  };
}

async function callWorker(method, pathname, body, env, headers = {}) {
  const url = `http://localhost:8787${pathname}`;
  const init = {
    method,
    headers: {
      Origin: 'http://localhost:5173',
      ...headers,
    },
  };
  if (body !== undefined) {
    init.body = typeof body === 'string' ? body : JSON.stringify(body);
    if (!init.headers['Content-Type']) {
      init.headers['Content-Type'] = 'application/json';
    }
  }
  const req = new Request(url, init);
  const res = await worker.fetch(req, env);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // Non-JSON response (e.g., 204/403)
  }
  return { res, text, json };
}

describe('RE:JOIN AI Worker — Checkpoint 2 End-to-End Suite', () => {
  it('GET /health returns status, model, and ai_binding=true', async () => {
    const env = makeEnv(() => ({ response: 'unused' }));
    const { res, json } = await callWorker('GET', '/health', undefined, env);
    assert.equal(res.status, 200);
    assert.equal(json.status, 'ok');
    assert.equal(json.service, 'rejoin-ai-worker');
    assert.equal(json.ai_model, '@cf/meta/llama-3.1-8b-instruct');
    assert.equal(json.ai_binding, true);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'http://localhost:5173');
  });

  it('handles CORS OPTIONS preflight for allowed, disallowed, and unset ALLOWED_ORIGINS', async () => {
    const env = makeEnv(() => ({ response: 'ok' }), { ALLOWED_ORIGINS: 'https://allowed.example' });

    const okPreflight = await callWorker('OPTIONS', '/api/chat', undefined, env, {
      Origin: 'https://allowed.example',
    });
    assert.equal(okPreflight.res.status, 204);
    assert.equal(okPreflight.res.headers.get('Access-Control-Allow-Origin'), 'https://allowed.example');

    const badPreflight = await callWorker('OPTIONS', '/api/chat', undefined, env, {
      Origin: 'https://evil.example',
    });
    assert.equal(badPreflight.res.status, 403);

    // Fail-closed when ALLOWED_ORIGINS is unset: localhost allowed, external blocked
    const unsetEnv = makeEnv(() => ({ response: 'ok' }), { ALLOWED_ORIGINS: '' });
    const localPreflight = await callWorker('OPTIONS', '/api/chat', undefined, unsetEnv, {
      Origin: 'http://localhost:5173',
    });
    assert.equal(localPreflight.res.status, 204);
    const externalPreflight = await callWorker('OPTIONS', '/api/chat', undefined, unsetEnv, {
      Origin: 'https://untrusted.example',
    });
    assert.equal(externalPreflight.res.status, 403);
  });

  it('tests Alex across 5 questions including one absent from alex.json', async () => {
    const questions = [
      { q: 'Where is Conference Room A?', marker: 'Conference Room A' },
      { q: 'Where is Michael Scott?', marker: 'Michael Scott' },
      { q: 'What is the office WiFi password?', marker: 'DunderMifflinPaper' },
      { q: 'What meetings are scheduled today?', marker: 'Weekly Sales Strategy' },
      { q: 'What is the cafeteria sushi menu on Mars?', marker: 'do not guess or fabricate' },
    ];

    const env = makeEnv((_model, payload) => {
      const sys = payload.messages[0].content;
      const userMsg = payload.messages[payload.messages.length - 1].content;
      if (userMsg.includes('Mars')) {
        assert.ok(sys.includes('do not guess or fabricate'));
        return { response: "I don't have information about a Mars cafeteria sushi menu in our office records." };
      }
      return { response: `Grounded reply for: ${userMsg}` };
    });

    let convId;
    for (const item of questions) {
      const { res, json } = await callWorker(
        'POST',
        '/api/chat',
        { role: 'alex', message: item.q, conversationId: convId },
        env,
      );
      assert.equal(res.status, 200);
      assert.equal(json.role, 'alex');
      convId = json.conversationId;
      const sysPrompt = env.AI.calls[env.AI.calls.length - 1].payload.messages[0].content;
      assert.ok(sysPrompt.includes(item.marker));
    }
    assert.equal(env.AI.calls.length, 5);
  });

  it('supports all four chat roles (alex, maya, ryan, zara) with role-specific knowledge', async () => {
    const expectedMarkers = {
      alex: 'DunderMifflinPaper',
      maya: 'Lackawanna County',
      ryan: 'HR-101',
      zara: 'GlobalProtect',
    };

    for (const role of ['alex', 'maya', 'ryan', 'zara']) {
      const env = makeEnv((_model, payload) => {
        const systemContent = payload.messages[0].content;
        assert.ok(
          systemContent.includes(expectedMarkers[role]),
          `System prompt for ${role} should include ${expectedMarkers[role]}`,
        );
        return { response: `Reply from ${role}` };
      });

      const { res, json } = await callWorker(
        'POST',
        '/api/chat',
        { role, message: 'Help me with info', conversationId: `conv-${role}-1` },
        env,
      );

      assert.equal(res.status, 200);
      assert.equal(json.success, true);
      assert.equal(json.role, role);
      assert.equal(json.reply, `Reply from ${role}`);
      assert.equal(json.conversationId, `conv-${role}-1`);
      assert.equal(json.historyTurns, 1);
    }
  });

  it('handles unknown questions with grounded prompt rules', async () => {
    const env = makeEnv((_model, payload) => {
      const sys = payload.messages[0].content;
      assert.ok(sys.includes('do not guess or fabricate'));
      return { response: "I don't have information about Michael's private salary in my records." };
    });

    const { res, json } = await callWorker(
      'POST',
      '/api/chat',
      { role: 'ryan', message: "What is Michael Scott's exact salary?" },
      env,
    );

    assert.equal(res.status, 200);
    assert.equal(json.success, true);
    assert.ok(json.conversationId.length > 0);
    assert.match(json.reply, /don't have information/i);
  });

  it('isolates conversation history across conversationIds and roles, and bounds to 5 turns', async () => {
    const env = makeEnv((_model, payload) => {
      const lastUser = payload.messages[payload.messages.length - 1].content;
      return { response: `Echo: ${lastUser}` };
    });

    // Send 6 turns on conv-bound-test
    for (let i = 1; i <= 6; i += 1) {
      const { res, json } = await callWorker(
        'POST',
        '/api/chat',
        { role: 'alex', message: `Turn ${i}`, conversationId: 'conv-bound-test' },
        env,
      );
      assert.equal(res.status, 200);
      assert.equal(json.historyTurns, Math.min(i, 5));
    }

    // 7th turn should only see turns 2..6 in history (10 prior messages + 1 system + 1 new user = 12)
    await callWorker(
      'POST',
      '/api/chat',
      { role: 'alex', message: 'Turn 7', conversationId: 'conv-bound-test' },
      env,
    );
    const lastCallMsgs = env.AI.calls[env.AI.calls.length - 1].payload.messages;
    assert.equal(lastCallMsgs.length, 12);
    assert.equal(lastCallMsgs[1].content, 'Turn 2');

    // Different conversationId should have 0 prior turns
    await callWorker(
      'POST',
      '/api/chat',
      { role: 'alex', message: 'Fresh session', conversationId: 'conv-other-session' },
      env,
    );
    const freshMsgs = env.AI.calls[env.AI.calls.length - 1].payload.messages;
    assert.equal(freshMsgs.length, 2); // system + user only

    // Same conversationId with different role (maya) should be isolated
    await callWorker(
      'POST',
      '/api/chat',
      { role: 'maya', message: 'Maya fresh', conversationId: 'conv-bound-test' },
      env,
    );
    const mayaMsgs = env.AI.calls[env.AI.calls.length - 1].payload.messages;
    assert.equal(mayaMsgs.length, 2);
  });

  it('rejects invalid requests, missing fields, wrong methods, and unknown routes', async () => {
    const env = makeEnv(() => ({ response: 'unused' }));

    const badJson = await callWorker('POST', '/api/chat', '{bad json', env);
    assert.equal(badJson.res.status, 400);
    assert.equal(badJson.json.error, 'invalid_json');

    const arrayBody = await callWorker('POST', '/api/chat', '[]', env);
    assert.equal(arrayBody.res.status, 400);
    assert.equal(arrayBody.json.error, 'invalid_json');

    const missingRole = await callWorker('POST', '/api/chat', { message: 'hi' }, env);
    assert.equal(missingRole.res.status, 400);
    assert.equal(missingRole.json.error, 'missing_role');

    const badRole = await callWorker('POST', '/api/chat', { role: 'dwight', message: 'hi' }, env);
    assert.equal(badRole.res.status, 400);
    assert.equal(badRole.json.error, 'invalid_role');

    const missingMsgField = await callWorker('POST', '/api/chat', { role: 'alex' }, env);
    assert.equal(missingMsgField.res.status, 400);
    assert.equal(missingMsgField.json.error, 'missing_message');

    const emptyMsg = await callWorker('POST', '/api/chat', { role: 'alex', message: '   ' }, env);
    assert.equal(emptyMsg.res.status, 400);
    assert.equal(emptyMsg.json.error, 'missing_message');

    const badConvId = await callWorker('POST', '/api/chat', { role: 'alex', message: 'hi', conversationId: '   ' }, env);
    assert.equal(badConvId.res.status, 400);
    assert.equal(badConvId.json.error, 'invalid_conversation_id');

    const oversizedSegments = Array.from({ length: 201 }, (_, i) => ({
      timestamp: `10:${String(i % 60).padStart(2, '0')} AM`,
      speaker: 'Jim',
      text: 'Segment text',
    }));
    const oversizedRes = await callWorker(
      'POST',
      '/api/meeting/summarize',
      { meetingId: 'mtg-big', transcript: oversizedSegments },
      env,
    );
    assert.equal(oversizedRes.res.status, 413);
    assert.equal(oversizedRes.json.error, 'transcript_too_large');

    const missingMeetingId = await callWorker('POST', '/api/meeting/summarize', {}, env);
    assert.equal(missingMeetingId.res.status, 400);
    assert.equal(missingMeetingId.json.error, 'missing_meeting_id');

    const missingQuestion = await callWorker('POST', '/api/meeting/ask', { meetingId: 'mtg-1' }, env);
    assert.equal(missingQuestion.res.status, 400);
    assert.equal(missingQuestion.json.error, 'missing_question');

    const badInterval = await callWorker(
      'POST',
      '/api/meeting/summarize',
      { meetingId: 'mtg-2026-12-15-sales-weekly', missedInterval: { start: '11:30', end: '10:00' } },
      env,
    );
    assert.equal(badInterval.res.status, 400);
    assert.equal(badInterval.json.error, 'invalid_interval');

    const wrongMethod = await callWorker('GET', '/api/chat', undefined, env);
    assert.equal(wrongMethod.res.status, 405);

    const notFound = await callWorker('GET', '/api/does-not-exist', undefined, env);
    assert.equal(notFound.res.status, 404);
  });

  it('handles empty transcripts and missed intervals with no transcript content cleanly', async () => {
    const env = makeEnv(() => {
      throw new Error('AI should not be called for empty transcripts');
    });

    const emptyExplicit = await callWorker(
      'POST',
      '/api/meeting/summarize',
      { meetingId: 'mtg-empty-1', transcript: [] },
      env,
    );
    assert.equal(emptyExplicit.res.status, 200);
    assert.equal(emptyExplicit.json.empty, true);
    assert.equal(emptyExplicit.json.segmentCount, 0);
    assert.deepEqual(emptyExplicit.json.topics, []);
    assert.deepEqual(emptyExplicit.json.decisions, []);
    assert.deepEqual(emptyExplicit.json.actionItems, []);

    const emptyAsk = await callWorker(
      'POST',
      '/api/meeting/ask',
      { meetingId: 'mtg-never-seen', question: 'What was decided?' },
      env,
    );
    assert.equal(emptyAsk.res.status, 200);
    assert.equal(emptyAsk.json.grounded, false);
    assert.equal(emptyAsk.json.segmentCount, 0);

    const emptyInterval = await callWorker(
      'POST',
      '/api/meeting/summarize',
      {
        meetingId: 'mtg-2026-12-15-sales-weekly',
        missedInterval: { start: '11:30 AM', end: '11:45 AM' },
      },
      env,
    );
    assert.equal(emptyInterval.res.status, 200);
    assert.equal(emptyInterval.json.empty, true);
    assert.equal(emptyInterval.json.segmentCount, 0);
    assert.ok(emptyInterval.json.totalSegments > 0);
  });

  it('filters missedInterval accurately and extracts topics, decisions, actionItems, and explicit owners', async () => {
    const env = makeEnv((_model, payload) => {
      const userPrompt = payload.messages[1].content;
      // Interval 10:40 to 11:15 should include Dunder Deal (10:58 AM) and exclude 10:00 AM opening
      assert.ok(userPrompt.includes('The Dunder Deal'));
      assert.ok(!userPrompt.includes('Wayne Gretzky'));

      return {
        response: JSON.stringify({
          summary: 'The team approved The Dunder Deal and assigned year-end outreach tasks.',
          topics: ['The Dunder Deal Loyalty Bundle', 'Staples Lackawanna Threat', 'Year-End Outreach'],
          decisions: [
            { title: 'The Dunder Deal Approved', details: '10% discount over $1,000/mo effective Jan 1, 2027', timestamp: '10:58 AM' },
          ],
          actionItems: [
            { task: 'Design marketing materials', owner: 'Pam Beesly', dueDate: '' },
            { task: 'Update pricing sheet', owner: 'Jim Halpert', dueDate: '' },
            { task: 'Prepare client list', owner: '', dueDate: 'December 19' },
          ],
        }),
      };
    });

    const { res, json } = await callWorker(
      'POST',
      '/api/meeting/summarize',
      {
        meetingId: 'mtg-2026-12-15-sales-weekly',
        missedInterval: { start: '10:40', end: '11:15' },
      },
      env,
    );

    assert.equal(res.status, 200);
    assert.equal(json.success, true);
    assert.equal(json.segmentCount, 16);
    assert.equal(json.topics.length, 3);
    assert.equal(json.decisions.length, 1);
    assert.equal(json.actionItems[0].owner, 'Pam Beesly');
    assert.equal(json.actionItems[2].owner, 'Unassigned');
  });

  it('ingests incremental transcript segments per meetingId, isolates meetings, and powers Sam Q&A', async () => {
    const env = makeEnv((_model, payload) => {
      const content = payload.messages[1].content;
      if (content.includes('Meeting ID: mtg-alpha')) {
        assert.ok(content.includes('Launch moved to Friday'));
        assert.ok(!content.includes('Budget frozen'));
        return { response: 'Sam: Launch was moved to Friday by Alice.' };
      }
      return { response: 'Sam: Budget was frozen by Bob.' };
    });

    // Incremental segment 1 (out of chronological order to test sorting)
    const seg2 = await callWorker(
      'POST',
      '/api/meeting/transcript',
      {
        meetingId: 'mtg-alpha',
        segment: { timestamp: '09:15 AM', speaker: 'Alice', text: 'Launch moved to Friday.' },
      },
      env,
    );
    assert.equal(seg2.res.status, 200);
    assert.equal(seg2.json.totalSegments, 1);

    // Incremental segment 2 (earlier timestamp) + duplicate check
    const seg1 = await callWorker(
      'POST',
      '/api/meeting/transcript',
      {
        meetingId: 'mtg-alpha',
        segments: [
          { timestamp: '09:00 AM', speaker: 'Bob', text: 'Kickoff started.' },
          { timestamp: '09:15 AM', speaker: 'Alice', text: 'Launch moved to Friday.' },
        ],
      },
      env,
    );
    assert.equal(seg1.res.status, 200);
    assert.equal(seg1.json.addedCount, 1);
    assert.equal(seg1.json.totalSegments, 2);

    // Different meetingId: mtg-beta
    const segBeta = await callWorker(
      'POST',
      '/api/meeting/transcript',
      {
        meetingId: 'mtg-beta',
        segment: { timestamp: '02:00 PM', speaker: 'Bob', text: 'Budget frozen.' },
      },
      env,
    );
    assert.equal(segBeta.res.status, 200);
    assert.equal(segBeta.json.totalSegments, 1);

    // Ask Sam about mtg-alpha
    const askAlpha = await callWorker(
      'POST',
      '/api/meeting/ask',
      { meetingId: 'mtg-alpha', question: 'When is launch?' },
      env,
    );
    assert.equal(askAlpha.res.status, 200);
    assert.equal(askAlpha.json.grounded, true);
    assert.equal(askAlpha.json.segmentCount, 2);
    assert.match(askAlpha.json.answer, /Friday/);

    // Verify chronological ordering inside prompt
    const alphaPrompt = env.AI.calls[0].payload.messages[1].content;
    assert.ok(alphaPrompt.indexOf('09:00 AM') < alphaPrompt.indexOf('09:15 AM'));
  });

  it('handles Workers AI errors, missing AI binding, timeouts (504), and rate limits (429)', async () => {
    const missingAiEnv = makeEnv(undefined);
    const missingRes = await callWorker('POST', '/api/chat', { role: 'alex', message: 'hi' }, missingAiEnv);
    assert.equal(missingRes.res.status, 503);
    assert.equal(missingRes.json.error, 'ai_unavailable');

    const rateLimitEnv = makeEnv(() => {
      const err = new Error('429 Too Many Requests: neuron quota exceeded');
      err.status = 429;
      throw err;
    });
    const rlRes = await callWorker('POST', '/api/chat', { role: 'maya', message: 'status?' }, rateLimitEnv);
    assert.equal(rlRes.res.status, 429);
    assert.equal(rlRes.json.error, 'rate_limited');
    assert.equal(rlRes.res.headers.get('Retry-After'), '30');

    const timeoutEnv = makeEnv(() => {
      const err = new Error('Workers AI request timed out');
      err.name = 'TimeoutError';
      throw err;
    });
    const timeoutRes = await callWorker('POST', '/api/chat', { role: 'zara', message: 'VPN help' }, timeoutEnv);
    assert.equal(timeoutRes.res.status, 504);
    assert.equal(timeoutRes.json.error, 'ai_timeout');

    const crashAiEnv = makeEnv(() => {
      throw new Error('Upstream inference error');
    });
    const crashRes = await callWorker(
      'POST',
      '/api/meeting/ask',
      { meetingId: 'mtg-2026-12-15-sales-weekly', question: 'Who attended?' },
      crashAiEnv,
    );
    assert.equal(crashRes.res.status, 503);
    assert.equal(crashRes.json.error, 'ai_unavailable');
  });
});
