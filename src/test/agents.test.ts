import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  completeItemRecovery,
  scheduleItemRecovery,
  startOwnershipVerification,
  submitItemAndRunPipeline,
  submitOwnershipVerification,
} from '@/server/agents/orchestrator';
import { resetMemoryRepositoryForTests } from '@/server/repositories/itemRepository';
import * as geminiClient from '@/server/services/geminiClient';

describe('Multi-Agent Pipeline & Orchestrator', () => {
  beforeEach(() => {
    resetMemoryRepositoryForTests();
    vi.restoreAllMocks();
  });

  it('runs IntakeVision + MatchingDetective + Verification + RecoveryCoordinator end-to-end in deterministic offline mode', async () => {
    const foundRes = await submitItemAndRunPipeline({
      type: 'FOUND',
      title: 'Silver Casio Graphing Calculator',
      description:
        'Found a silver Casio scientific calculator in Campus Auditorium with yellow sticky note inside cover.',
      category: 'ELECTRONICS',
      zoneId: 'auditorium',
      occurredAt: new Date(Date.now() - 3600_000).toISOString(),
      primaryColors: ['silver'],
      brandOrModel: 'Casio fx-991EX',
      semanticTags: ['calculator', 'casio', 'scientific'],
      hiddenAttributes: ['Yellow sticky note inside cover with Ohm law formula'],
      contactHint: 'auditorium.desk@campus.edu',
    });

    expect(foundRes.item.hasHiddenClues).toBe(true);
    expect('hiddenAttributes' in foundRes.item).toBe(false);

    const lostRes = await submitItemAndRunPipeline({
      type: 'LOST',
      title: 'Casio Graphing Calculator',
      description:
        'Lost my silver Casio scientific calculator during morning lecture in Campus Auditorium.',
      category: 'ELECTRONICS',
      zoneId: 'auditorium',
      occurredAt: new Date(Date.now() - 7200_000).toISOString(),
      primaryColors: ['silver'],
      brandOrModel: 'Casio fx-991EX',
      semanticTags: ['calculator', 'casio', 'scientific'],
      hiddenAttributes: [],
      contactHint: 'student@campus.edu',
    });

    expect(lostRes.newMatches.length).toBeGreaterThanOrEqual(1);
    const match = lostRes.newMatches[0]!;
    expect(match.overallScore).toBeGreaterThanOrEqual(75);

    const started = await startOwnershipVerification({
      matchId: match.id,
      claimantLabel: 'Test Student',
    });
    expect(started.session.questions.length).toBeGreaterThanOrEqual(2);

    const submitted = await submitOwnershipVerification({
      sessionId: started.session.id,
      answers: started.session.questions.map((q, idx) => ({
        questionId: q.id,
        answer:
          idx === 0
            ? 'Yellow sticky note inside cover with Ohm law formula on my Casio fx-991EX'
            : 'Left it in Campus Auditorium during lecture',
      })),
    });

    expect(submitted.session.evaluation?.verdict).toBe('VERIFIED');
    expect(submitted.issuedPass?.handoffCode).toMatch(/^TB-\d{4}-[A-Z0-9]{2}$/);
    expect(submitted.issuedPass?.qrSvg).toContain('<svg');
    expect(submitted.match.recoveryHandoff?.hasHandoffPass).toBe(true);
    expect('handoffCode' in (submitted.match.recoveryHandoff ?? {})).toBe(false);

    const scheduled = await scheduleItemRecovery({
      matchId: match.id,
      pickupDesk: 'Main Gate 24/7 Security Desk',
      pickupTime: 'Today 5:00 PM',
    });
    expect(scheduled.status).toBe('HANDOFF_SCHEDULED');

    const completed = await completeItemRecovery({
      matchId: match.id,
      handoffCode: submitted.issuedPass!.handoffCode,
      verifiedByStaff: 'Officer Patel',
    });
    expect(completed.status).toBe('RECOVERED');
    expect(completed.agentTrace.length).toBeGreaterThanOrEqual(4);
  });

  it('uses mocked Gemini structured JSON outputs when Gemini client returns data', async () => {
    const spy = vi
      .spyOn(geminiClient, 'generateStructuredJsonWithGemini')
      .mockResolvedValueOnce({
        category: 'BOTTLES',
        title: 'Blue HydroFlask Insulated Bottle',
        primaryColors: ['blue'],
        brandOrModel: 'HydroFlask',
        publicSummary: 'Blue insulated steel water bottle found near Sports Complex.',
        semanticTags: ['water-bottle', 'insulated', 'blue', 'steel'],
        hiddenAttributes: ['Hexagonal mountain sticker on base', 'Small rim dent'],
      })
      .mockResolvedValueOnce({
        aiRationale:
          'High attribute and spatial match with the blue HydroFlask bottle reported lost at Sports Complex.',
      });

    const created = await submitItemAndRunPipeline({
      type: 'FOUND',
      title: 'Blue Insulated Bottle',
      description: 'Found a blue bottle at Sports Complex bleachers.',
      category: 'BOTTLES',
      zoneId: 'sports-complex',
      occurredAt: new Date(Date.now() - 1800_000).toISOString(),
      primaryColors: ['blue'],
      brandOrModel: 'HydroFlask',
      semanticTags: ['water-bottle', 'blue'],
      hiddenAttributes: [],
      contactHint: 'gym.desk@campus.edu',
    });

    expect(spy).toHaveBeenCalled();
    expect(created.item.aiEngine).toBe('gemini');
    expect(created.newMatches.length).toBeGreaterThanOrEqual(1);
    expect(created.newMatches[0]?.aiRationale).toContain('Sports Complex');
  });
});
