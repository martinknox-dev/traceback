import { beforeEach, describe, expect, it } from 'vitest';
import { GET as getHealth } from '@/app/api/health/route';
import { POST as analyzeItem } from '@/app/api/items/analyze/route';
import { GET as getItems, POST as postItem } from '@/app/api/items/route';
import { GET as getMatches } from '@/app/api/matches/route';
import {
  GET as getNotifications,
  PATCH as patchNotifications,
} from '@/app/api/notifications/route';
import { POST as completeRecovery } from '@/app/api/recovery/complete/route';
import { POST as scheduleRecovery } from '@/app/api/recovery/schedule/route';
import { POST as startVerification } from '@/app/api/verification/start/route';
import { POST as submitVerification } from '@/app/api/verification/submit/route';
import { resetMemoryRepositoryForTests } from '@/server/repositories/itemRepository';
import { resetRateLimiter } from '@/server/services/rateLimiter';

function jsonReq(url: string, method: string, body?: unknown): Request {
  return new Request(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe('API Route Integration Lifecycle', () => {
  beforeEach(() => {
    resetMemoryRepositoryForTests();
    resetRateLimiter();
  });

  it('returns healthy readiness status on GET /api/health', async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      status: string;
      service: string;
      storage: string;
      aiMode: string;
    };
    expect(data.status).toBe('ok');
    expect(data.service).toBe('traceback');
    expect(['memory', 'firestore']).toContain(data.storage);
    expect(['fallback', 'gemini']).toContain(data.aiMode);
  });

  it('never leaks hiddenAttributes across GET /api/items and GET /api/matches', async () => {
    const itemsRes = await getItems(new Request('http://localhost/api/items'));
    expect(itemsRes.status).toBe(200);
    const itemsBody = await itemsRes.text();
    const parsedItems = JSON.parse(itemsBody) as {
      items: Array<Record<string, unknown>>;
    };
    for (const item of parsedItems.items) {
      expect('hiddenAttributes' in item).toBe(false);
      expect('contactHint' in item).toBe(false);
    }
    expect(itemsBody).not.toContain('hiddenAttributes');
    expect(itemsBody).not.toContain('contactHint');
    expect(itemsBody).not.toContain('red circular dot sticker');

    const matchesRes = await getMatches(
      new Request('http://localhost/api/matches'),
    );
    expect(matchesRes.status).toBe(200);
    const matchesBody = await matchesRes.text();
    expect(matchesBody).not.toContain('hiddenAttributes');
    expect(matchesBody).not.toContain('Maya Rao');
  });

  it('executes full verification, scheduling, completion, and rejects illegal transitions with 409', async () => {
    // 1. Analyze endpoint
    const analyzeRes = await analyzeItem(
      jsonReq('http://localhost/api/items/analyze', 'POST', {
        type: 'LOST',
        description: 'Lost my black SoundCore earbuds case at Central Library.',
      }),
    );
    expect(analyzeRes.status).toBe(200);

    // 2. Reject illegal schedule before verification (409)
    const illegalSchedule = await scheduleRecovery(
      jsonReq('http://localhost/api/recovery/schedule', 'POST', {
        matchId: 'match-demo-earbuds',
        pickupDesk: 'Main Gate 24/7 Security Desk',
        pickupTime: 'Today 5:00 PM',
      }),
    );
    expect(illegalSchedule.status).toBe(409);

    // 3. Start verification on demo earbuds match
    const startRes = await startVerification(
      jsonReq('http://localhost/api/verification/start', 'POST', {
        matchId: 'match-demo-earbuds',
        claimantLabel: 'Arjun',
      }),
    );
    expect(startRes.status).toBe(201);
    const startData = (await startRes.json()) as {
      session: { id: string; questions: Array<{ id: string }> };
    };

    // 4. Submit invalid/wrong answers -> REJECTED without leaking hidden clue
    const wrongRes = await submitVerification(
      jsonReq('http://localhost/api/verification/submit', 'POST', {
        sessionId: startData.session.id,
        answers: startData.session.questions.map((q) => ({
          questionId: q.id,
          answer: 'No markings at all, brand new',
        })),
      }),
    );
    expect(wrongRes.status).toBe(200);
    const wrongText = await wrongRes.text();
    expect(wrongText).toContain('REJECTED');
    expect(wrongText).not.toContain('medium-blue silicone');

    // 5. Retry verification with accurate proof -> VERIFIED
    const retryStart = await startVerification(
      jsonReq('http://localhost/api/verification/start', 'POST', {
        matchId: 'match-demo-earbuds',
        claimantLabel: 'Arjun',
      }),
    );
    const retryData = (await retryStart.json()) as {
      session: { id: string; questions: Array<{ id: string }> };
    };

    const passRes = await submitVerification(
      jsonReq('http://localhost/api/verification/submit', 'POST', {
        sessionId: retryData.session.id,
        answers: retryData.session.questions.map((q, idx) => ({
          questionId: q.id,
          answer:
            idx === 0
              ? 'Tiny red dot sticker inside top lid and diagonal scuff near USB-C port'
              : 'Medium-blue silicone tip on right earbud, left at Central Library quiet booth',
        })),
      }),
    );
    expect(passRes.status).toBe(200);
    const passData = (await passRes.json()) as {
      session: { evaluation: { verdict: string; confidenceScore: number } };
      match: { recoveryHandoff: { hasHandoffPass: boolean } };
      issuedPass: { handoffCode: string; qrPayload: string; qrSvg: string };
    };
    expect(passData.session.evaluation.verdict).toBe('VERIFIED');
    expect(passData.match.recoveryHandoff.hasHandoffPass).toBe(true);
    expect('handoffCode' in passData.match.recoveryHandoff).toBe(false);
    expect('handoffCodeHash' in passData.match.recoveryHandoff).toBe(false);
    const code = passData.issuedPass.handoffCode;

    // 5b. Public GET /api/matches and GET /api/notifications must NOT leak handoffCode
    const publicMatchesAfterPass = await (
      await getMatches(new Request('http://localhost/api/matches'))
    ).text();
    expect(publicMatchesAfterPass).not.toContain(code);
    expect(publicMatchesAfterPass).not.toContain('handoffCodeHash');
    const publicNotifsAfterPass = await (await getNotifications()).text();
    expect(publicNotifsAfterPass).not.toContain(code);

    // 6. Schedule & complete recovery
    const schedRes = await scheduleRecovery(
      jsonReq('http://localhost/api/recovery/schedule', 'POST', {
        matchId: 'match-demo-earbuds',
        pickupDesk: 'Central Library Helpdesk (Ground Floor)',
        pickupTime: 'Today 4:00 PM',
      }),
    );
    expect(schedRes.status).toBe(200);

    const completeRes = await completeRecovery(
      jsonReq('http://localhost/api/recovery/complete', 'POST', {
        matchId: 'match-demo-earbuds',
        handoffCode: code,
        verifiedByStaff: 'Desk Steward',
      }),
    );
    expect(completeRes.status).toBe(200);

    // 7. Re-completing closed match returns 409 Conflict
    const repeatRes = await completeRecovery(
      jsonReq('http://localhost/api/recovery/complete', 'POST', {
        matchId: 'match-demo-earbuds',
        handoffCode: code,
      }),
    );
    expect(repeatRes.status).toBe(409);

    // 8. Notifications endpoint works and marks read
    const notifGet = await getNotifications();
    expect(notifGet.status).toBe(200);
    const notifPatch = await patchNotifications(
      jsonReq('http://localhost/api/notifications', 'PATCH', { all: true }),
    );
    expect(notifPatch.status).toBe(200);
  });

  it('rejects invalid POST /api/items payloads with 400', async () => {
    const res = await postItem(
      jsonReq('http://localhost/api/items', 'POST', {
        type: 'LOST',
        title: 'x',
        description: 'short',
      }),
    );
    expect(res.status).toBe(400);
  });
});
