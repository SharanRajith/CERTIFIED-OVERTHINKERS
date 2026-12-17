import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import {
  askMeeting,
  askReceptionist,
  chatWithColleague,
  checkWorkerHealth,
  getMemoryWallIntelligence,
  getWorkerBaseUrl,
  pushTranscriptSegments,
  summarizeMeeting,
} from '../../src/services/aiWorkerService.js';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('aiWorkerService — Person 04 Integration Client', () => {
  it('resolves configurable base URL without trailing slash', () => {
    assert.equal(getWorkerBaseUrl(), 'http://localhost:8787');
    assert.equal(getWorkerBaseUrl('http://127.0.0.1:9999/'), 'http://127.0.0.1:9999');
  });

  it('checkWorkerHealth reports live status and offline state clearly', async () => {
    globalThis.fetch = async (url) => {
      assert.equal(url, 'http://localhost:8787/health');
      return new Response(
        JSON.stringify({
          status: 'ok',
          ai_binding: true,
          ai_model: '@cf/meta/llama-3.1-8b-instruct',
          environment: 'development',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    const live = await checkWorkerHealth();
    assert.equal(live.ok, true);
    assert.equal(live.source, 'live');
    assert.equal(live.isDemo, false);
    assert.equal(live.aiBinding, true);

    globalThis.fetch = async () => {
      throw new Error('ECONNREFUSED');
    };
    const offline = await checkWorkerHealth();
    assert.equal(offline.ok, false);
    assert.equal(offline.source, 'offline');
    assert.equal(offline.isDemo, true);
    assert.equal(offline.error.retryable, true);
  });

  it('connects Receptionist (alex) and colleagues (maya, ryan, zara) to POST /api/chat and retries transient 503', async () => {
    let attempts = 0;
    globalThis.fetch = async (_url, init) => {
      attempts += 1;
      const body = JSON.parse(init.body);
      if (attempts === 1) {
        return new Response(
          JSON.stringify({ success: false, error: 'ai_unavailable', message: 'Temporary error' }),
          { status: 503, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({
          success: true,
          role: body.role,
          reply: `${body.role}: Conference Room A is on floor 2.`,
          conversationId: 'conv-live-1',
          historyTurns: 1,
          model: '@cf/meta/llama-3.1-8b-instruct',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    const alexRes = await askReceptionist('Where is Conference Room A?');
    assert.equal(attempts, 2);
    assert.equal(alexRes.ok, true);
    assert.equal(alexRes.source, 'live');
    assert.equal(alexRes.isDemo, false);
    assert.equal(alexRes.navigateTo, 'conference-a');
    assert.equal(alexRes.conversationId, 'conv-live-1');

    const mayaRes = await chatWithColleague({ role: 'maya', message: 'Q4 status?', conversationId: 'conv-live-1' });
    assert.equal(mayaRes.ok, true);
    assert.equal(mayaRes.role, 'maya');
    assert.equal(mayaRes.source, 'live');
  });

  it('falls back cleanly to Checkpoint 1 sample data when backend fails or rate-limits', async () => {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({ success: false, error: 'rate_limited', message: 'Rate limit exceeded' }),
        { status: 429, headers: { 'Content-Type': 'application/json' } },
      );

    const alexFallback = await askReceptionist('Where is the conference room?');
    assert.equal(alexFallback.ok, false);
    assert.equal(alexFallback.source, 'demo-fallback');
    assert.equal(alexFallback.isDemo, true);
    assert.equal(alexFallback.fallbackUsed, true);
    assert.equal(alexFallback.navigateTo, 'conference-a');
    assert.equal(alexFallback.error.status, 429);
    assert.equal(alexFallback.error.retryable, true);

    const ryanErr = await chatWithColleague({ role: 'ryan', message: 'What is PTO policy?' });
    assert.equal(ryanErr.ok, false);
    assert.equal(ryanErr.source, 'error');
    assert.equal(ryanErr.fallbackUsed, false);
    assert.equal(ryanErr.error.code, 'rate_limited');
  });

  it('supports RejoinZone (summarize + ask), MemoryWall intelligence, and incremental transcripts with live/demo distinction', async () => {
    globalThis.fetch = async (url) => {
      if (url.endsWith('/api/meeting/summarize')) {
        return new Response(
          JSON.stringify({
            success: true,
            meetingId: 'mtg-2026-12-15-sales-weekly',
            summary: 'Live Sam summary.',
            topics: ['The Dunder Deal'],
            decisions: [{ title: 'The Dunder Deal Approved', details: '10% bundle', timestamp: '10:58 AM' }],
            actionItems: [{ task: 'Update pricing sheet', owner: 'Jim Halpert', dueDate: 'Dec 24' }],
            missedInterval: { start: '10:48 AM', end: '11:15 AM' },
            segmentCount: 14,
            totalSegments: 28,
            model: '@cf/meta/llama-3.1-8b-instruct',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/api/meeting/ask')) {
        return new Response(
          JSON.stringify({
            success: true,
            meetingId: 'mtg-2026-12-15-sales-weekly',
            answer: 'The Dunder Deal gives 10% off.',
            grounded: true,
            segmentCount: 14,
            model: '@cf/meta/llama-3.1-8b-instruct',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({
          success: true,
          meetingId: 'mtg-live',
          addedCount: 1,
          totalSegments: 1,
          message: 'Transcript segment accepted',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    const liveSum = await summarizeMeeting();
    assert.equal(liveSum.ok, true);
    assert.equal(liveSum.source, 'live');
    assert.equal(liveSum.isDemo, false);
    assert.equal(liveSum.topics[0], 'The Dunder Deal');

    const liveAsk = await askMeeting({ question: 'What is The Dunder Deal?' });
    assert.equal(liveAsk.ok, true);
    assert.equal(liveAsk.source, 'live');
    assert.equal(liveAsk.grounded, true);

    const liveWall = await getMemoryWallIntelligence();
    assert.equal(liveWall.source, 'live');
    assert.equal(liveWall.decisions.length, 1);

    const segPush = await pushTranscriptSegments({
      meetingId: 'mtg-live',
      segment: { timestamp: '10:00 AM', speaker: 'Jim', text: 'Hi' },
    });
    assert.equal(segPush.ok, true);
    assert.equal(segPush.addedCount, 1);

    // Offline fallback check for RejoinZone + MemoryWall
    globalThis.fetch = async () => {
      throw new Error('Offline');
    };
    const fallbackSum = await summarizeMeeting({ retries: 0 });
    assert.equal(fallbackSum.ok, false);
    assert.equal(fallbackSum.source, 'demo-fallback');
    assert.equal(fallbackSum.isDemo, true);
    assert.ok(fallbackSum.summary.length > 0);

    const fallbackAsk = await askMeeting({ question: 'What did I miss?', retries: 0 });
    assert.equal(fallbackAsk.ok, false);
    assert.equal(fallbackAsk.source, 'demo-fallback');
    assert.equal(fallbackAsk.isDemo, true);
    assert.match(fallbackAsk.answer, /10:48 AM/);

    const fallbackWall = await getMemoryWallIntelligence();
    assert.equal(fallbackWall.source, 'demo-fallback');
    assert.equal(fallbackWall.isDemo, true);
    assert.ok(fallbackWall.decisions.length >= 2);
  });
});
