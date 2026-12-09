import { describe, expect, it } from 'vitest';
import type { ItemRecord } from '@/features/items/schemas';
import {
  computeLocationProximityScore,
  computeTemporalPlausibilityScore,
  computeVisualSemanticScore,
  scoreLostFoundPair,
} from '@/server/services/matchingEngine';

function makeItem(overrides: Partial<ItemRecord>): ItemRecord {
  const now = '2026-12-09T10:00:00.000Z';
  return {
    id: 'item-test',
    type: 'LOST',
    status: 'OPEN',
    title: 'Matte Black Wireless Earbuds Case',
    description: 'Dropped matte black SoundCore wireless earbuds case.',
    publicSummary: 'Matte black SoundCore wireless earbuds case.',
    category: 'ELECTRONICS',
    zoneId: 'central-library',
    occurredAt: now,
    createdAt: now,
    updatedAt: now,
    primaryColors: ['black'],
    brandOrModel: 'SoundCore Liberty',
    semanticTags: ['earbuds', 'charging-case', 'wireless'],
    hiddenAttributes: ['Red dot sticker inside lid'],
    contactHint: 'test@campus.edu',
    imageDataUrl: 'data:image/svg+xml;utf8,<svg></svg>',
    aiEngine: 'fallback',
    agentTrace: [],
    ...overrides,
  };
}

describe('matchingEngine', () => {
  it('scores identical visual/semantic items highly', () => {
    const lost = makeItem({ type: 'LOST' });
    const found = makeItem({ type: 'FOUND', id: 'item-found' });
    const score = computeVisualSemanticScore(lost, found);
    expect(score).toBeGreaterThanOrEqual(90);
  });

  it('gives 100 proximity for identical zone and decays over distance', () => {
    const same = computeLocationProximityScore(
      'central-library',
      'central-library',
    );
    const far = computeLocationProximityScore(
      'central-library',
      'sports-complex',
    );

    expect(same.distanceMeters).toBe(0);
    expect(same.score).toBe(100);
    expect(far.distanceMeters).toBeGreaterThan(200);
    expect(far.score).toBeLessThan(same.score);
  });

  it('penalizes impossible timelines where foundAt is days before lostAt', () => {
    const lostAt = '2026-12-09T12:00:00.000Z';
    const foundAfter = computeTemporalPlausibilityScore(
      lostAt,
      '2026-12-09T14:00:00.000Z',
    );
    const foundThreeDaysBefore = computeTemporalPlausibilityScore(
      lostAt,
      '2026-12-06T12:00:00.000Z',
    );

    expect(foundAfter.score).toBe(100);
    expect(foundAfter.hoursDelta).toBe(2);
    expect(foundThreeDaysBefore.score).toBeLessThanOrEqual(10);
    expect(foundThreeDaysBefore.hoursDelta).toBe(-72);
  });

  it('caps overall score when non-OTHER categories conflict', () => {
    const lost = makeItem({ type: 'LOST', category: 'ELECTRONICS' });
    const found = makeItem({
      type: 'FOUND',
      category: 'BOTTLES',
      title: 'Blue Bottle',
      brandOrModel: 'HydroFlask',
      primaryColors: ['blue'],
      semanticTags: ['bottle'],
    });
    const result = scoreLostFoundPair(lost, found);
    expect(result.overallScore).toBeLessThanOrEqual(38);
  });

  it('ranks closer and newer matching candidates above distant ones', () => {
    const lost = makeItem({
      type: 'LOST',
      zoneId: 'central-library',
      occurredAt: '2026-12-09T09:00:00.000Z',
    });
    const nearFound = makeItem({
      type: 'FOUND',
      id: 'near',
      zoneId: 'central-library',
      occurredAt: '2026-12-09T10:00:00.000Z',
    });
    const distantFound = makeItem({
      type: 'FOUND',
      id: 'distant',
      zoneId: 'bus-bay',
      occurredAt: '2026-12-13T10:00:00.000Z',
    });

    const nearScore = scoreLostFoundPair(lost, nearFound);
    const distantScore = scoreLostFoundPair(lost, distantFound);
    expect(nearScore.overallScore).toBeGreaterThan(distantScore.overallScore);
  });
});
