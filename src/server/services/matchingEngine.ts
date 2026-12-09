import type { ItemRecord } from '@/features/items/schemas';
import type { ScoreBreakdown } from '@/features/matching/schemas';
import { getCampusZoneOrDefault } from '@/lib/campusZones';
import { hoursBetween } from '@/lib/dateUtils';
import { clampScore, haversineMeters } from '@/lib/utils';

const STOP_WORDS = new Set([
  'the',
  'a',
  'an',
  'and',
  'or',
  'with',
  'in',
  'on',
  'at',
  'near',
  'by',
  'of',
  'to',
  'for',
  'is',
  'was',
  'it',
  'my',
  'item',
  'lost',
  'found',
]);

function tokenize(text: string): Set<string> {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  return new Set(tokens);
}

function jaccardSimilarity(setA: Set<string>, setB: Set<string>): number {
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function computeVisualSemanticScore(
  itemA: Pick<
    ItemRecord,
    'category' | 'primaryColors' | 'brandOrModel' | 'semanticTags' | 'title' | 'publicSummary'
  >,
  itemB: Pick<
    ItemRecord,
    'category' | 'primaryColors' | 'brandOrModel' | 'semanticTags' | 'title' | 'publicSummary'
  >,
): number {
  const categoryScore =
    itemA.category === itemB.category
      ? 100
      : itemA.category === 'OTHER' || itemB.category === 'OTHER'
        ? 45
        : 10;

  const colorsA = new Set(itemA.primaryColors.map((c) => c.toLowerCase().trim()));
  const colorsB = new Set(itemB.primaryColors.map((c) => c.toLowerCase().trim()));
  const colorScore =
    colorsA.size === 0 || colorsB.size === 0
      ? 40
      : jaccardSimilarity(colorsA, colorsB) * 100;

  const brandA = itemA.brandOrModel.toLowerCase().trim();
  const brandB = itemB.brandOrModel.toLowerCase().trim();
  let brandScore = 35;
  if (brandA !== 'unknown' && brandB !== 'unknown' && brandA && brandB) {
    if (brandA === brandB || brandA.includes(brandB) || brandB.includes(brandA)) {
      brandScore = 100;
    } else {
      brandScore = 15;
    }
  }

  const tagsA = new Set([
    ...itemA.semanticTags.map((t) => t.toLowerCase().trim()),
    ...tokenize(`${itemA.title} ${itemA.publicSummary}`),
  ]);
  const tagsB = new Set([
    ...itemB.semanticTags.map((t) => t.toLowerCase().trim()),
    ...tokenize(`${itemB.title} ${itemB.publicSummary}`),
  ]);
  const tagOverlapScore = jaccardSimilarity(tagsA, tagsB) * 100;

  const weighted =
    categoryScore * 0.35 +
    colorScore * 0.25 +
    brandScore * 0.15 +
    tagOverlapScore * 0.25;

  return clampScore(weighted);
}

export function computeLocationProximityScore(
  zoneIdA: string,
  zoneIdB: string,
): { score: number; distanceMeters: number } {
  const zoneA = getCampusZoneOrDefault(zoneIdA);
  const zoneB = getCampusZoneOrDefault(zoneIdB);
  const distanceMeters = haversineMeters(
    zoneA.lat,
    zoneA.lng,
    zoneB.lat,
    zoneB.lng,
  );

  // Exponential decay tailored to a ~1 km campus footprint
  const score = clampScore(100 * Math.exp(-distanceMeters / 520));
  return { score, distanceMeters };
}

/**
 * Evaluates chronological plausibility between `lostAt` and `foundAt`.
 * `hoursDelta = foundAt - lostAt`.
 * - Found after lost (within 0..24h): high plausibility (85..100).
 * - Found up to 2h before lost: small recall/clock tolerance (72..84).
 * - Found days before lost (`hoursDelta < -24`): impossible timeline, penalized <= 10.
 */
export function computeTemporalPlausibilityScore(
  lostOccurredAt: string,
  foundOccurredAt: string,
): { score: number; hoursDelta: number } {
  const hoursDelta = Number(hoursBetween(lostOccurredAt, foundOccurredAt).toFixed(1));

  if (hoursDelta < -24) {
    return { score: 5, hoursDelta };
  }
  if (hoursDelta < -2) {
    // Between 2h and 24h before reported loss: steep penalty
    const penalty = clampScore(45 - Math.abs(hoursDelta) * 1.6, 10, 45);
    return { score: penalty, hoursDelta };
  }
  if (hoursDelta < 0) {
    // Minor clock / recall tolerance (-2h to 0h)
    return { score: 82, hoursDelta };
  }
  if (hoursDelta <= 6) {
    return { score: 100, hoursDelta };
  }
  if (hoursDelta <= 72) {
    // Gradual decay from 96 down toward 58 over 3 days
    const score = clampScore(96 - ((hoursDelta - 6) / 66) * 38, 55, 96);
    return { score, hoursDelta };
  }

  // Older than 3 days: slow decay down to 25
  const extraDays = (hoursDelta - 72) / 24;
  const score = clampScore(55 * Math.exp(-extraDays / 7), 20, 55);
  return { score, hoursDelta };
}

export interface MatchCandidateScore {
  overallScore: number;
  breakdown: ScoreBreakdown;
}

export function scoreLostFoundPair(
  lostItem: ItemRecord,
  foundItem: ItemRecord,
): MatchCandidateScore {
  const visualSemantic = computeVisualSemanticScore(lostItem, foundItem);
  const { score: locationProximity, distanceMeters } =
    computeLocationProximityScore(lostItem.zoneId, foundItem.zoneId);
  const { score: temporalPlausibility, hoursDelta } =
    computeTemporalPlausibilityScore(lostItem.occurredAt, foundItem.occurredAt);

  // Hard category mismatch guardrail: vastly different non-OTHER categories cap score
  const rawOverall =
    visualSemantic * 0.5 +
    locationProximity * 0.25 +
    temporalPlausibility * 0.25;

  const isIncompatibleCategory =
    lostItem.category !== foundItem.category &&
    lostItem.category !== 'OTHER' &&
    foundItem.category !== 'OTHER';

  const overallScore = isIncompatibleCategory
    ? clampScore(Math.min(rawOverall, 38))
    : clampScore(rawOverall);

  return {
    overallScore,
    breakdown: {
      visualSemantic,
      locationProximity,
      temporalPlausibility,
      distanceMeters,
      hoursDelta,
    },
  };
}
