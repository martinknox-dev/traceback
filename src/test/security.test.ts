import { describe, expect, it, vi } from 'vitest';
import type { ItemRecord } from '@/features/items/schemas';
import { safeExternalUrl } from '@/lib/utils';
import {
  containsLeakedClue,
  evaluateVerificationSubmission,
  generateVerificationQuestions,
} from '@/server/agents/verificationAgent';
import { toPublicItemDTO, toPublicMatchDTO } from '@/server/services/dtoMappers';
import * as geminiClient from '@/server/services/geminiClient';
import {
  ImageValidationError,
  MAX_IMAGE_BYTES,
  MAX_PERSISTED_IMAGE_BYTES,
  validateUploadedImageDataUrl,
} from '@/server/services/imageValidator';
import {
  checkRateLimit,
  getClientIdentifier,
  resetRateLimiter,
} from '@/server/services/rateLimiter';
import {
  assertValidStatusTransition,
  ConflictError,
} from '@/server/services/stateMachine';

function makeSecretItem(type: 'LOST' | 'FOUND'): ItemRecord {
  const now = '2026-12-09T10:00:00.000Z';
  return {
    id: `item-${type.toLowerCase()}`,
    type,
    status: 'MATCHED',
    title: 'Sample Item',
    description: 'Detailed item description.',
    publicSummary: 'Public safe summary.',
    category: 'ELECTRONICS',
    zoneId: 'central-library',
    occurredAt: now,
    createdAt: now,
    updatedAt: now,
    primaryColors: ['black'],
    brandOrModel: 'SoundCore',
    semanticTags: ['earbuds'],
    hiddenAttributes: ['SECRET_RED_DOT_STICKER', 'SERIAL_9941'],
    contactHint: 'secret.finder@campus.edu',
    imageDataUrl: 'data:image/svg+xml;utf8,<svg></svg>',
    aiEngine: 'fallback',
    agentTrace: [],
  };
}

describe('Security & Anti-Fraud Guards', () => {
  it('strips hiddenAttributes and contactHint from PublicItemDTO and PublicMatchDTO', () => {
    const lost = makeSecretItem('LOST');
    const found = makeSecretItem('FOUND');

    const publicItem = toPublicItemDTO(found);
    expect(publicItem.hasHiddenClues).toBe(true);
    expect('hiddenAttributes' in publicItem).toBe(false);
    expect('contactHint' in publicItem).toBe(false);

    const publicMatch = toPublicMatchDTO(
      {
        id: 'match-1',
        lostItemId: lost.id,
        foundItemId: found.id,
        status: 'MATCHED',
        overallScore: 92,
        breakdown: {
          visualSemantic: 90,
          locationProximity: 100,
          temporalPlausibility: 90,
          distanceMeters: 0,
          hoursDelta: 1,
        },
        aiRationale: 'Public rationale.',
        aiEngine: 'fallback',
        agentTrace: [],
        recoveryHandoff: {
          handoffCodeHash:
            'a'.repeat(64),
          pickupDesk: 'Main Gate 24/7 Security Desk',
        },
        createdAt: lost.createdAt,
        updatedAt: lost.updatedAt,
      },
      lost,
      found,
    );

    expect(publicMatch.recoveryHandoff?.hasHandoffPass).toBe(true);
    expect('handoffCodeHash' in (publicMatch.recoveryHandoff ?? {})).toBe(false);
    expect('handoffCode' in (publicMatch.recoveryHandoff ?? {})).toBe(false);

    const serialized = JSON.stringify(publicMatch);
    expect(serialized).not.toContain('SECRET_RED_DOT_STICKER');
    expect(serialized).not.toContain('SERIAL_9941');
    expect(serialized).not.toContain('secret.finder@campus.edu');
    expect(serialized).not.toContain('a'.repeat(64));
  });

  it('validates real PNG magic bytes and rejects spoofed or invalid uploads', () => {
    // Valid 16-byte PNG header buffer
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
      0x49, 0x48, 0x44, 0x52,
    ]).toString('base64');

    const validated = validateUploadedImageDataUrl(
      `data:image/png;base64,${validPng}`,
    );
    expect(validated.mimeType).toBe('image/png');

    // Spoofed JPEG header claiming to be PNG
    const spoofed = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]).toString('base64');

    expect(() =>
      validateUploadedImageDataUrl(`data:image/png;base64,${spoofed}`),
    ).toThrow(ImageValidationError);

    // SVG upload rejected
    const svgBase64 = Buffer.from('<svg></svg>').toString('base64');
    expect(() =>
      validateUploadedImageDataUrl(`data:image/svg+xml;base64,${svgBase64}`),
    ).toThrow(ImageValidationError);

    // Valid JPEG & WebP magic bytes pass
    const validJpeg = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]).toString('base64');
    expect(
      validateUploadedImageDataUrl(`data:image/jpeg;base64,${validJpeg}`).mimeType,
    ).toBe('image/jpeg');

    const validWebp = Buffer.from([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]).toString('base64');
    expect(
      validateUploadedImageDataUrl(`data:image/webp;base64,${validWebp}`).mimeType,
    ).toBe('image/webp');

    // Invalid base64 padding rejected
    expect(() =>
      validateUploadedImageDataUrl('data:image/png;base64,iVBORw0=AAA'),
    ).toThrow(ImageValidationError);

    // > 550 KB rejected in persist mode, allowed in analyze mode (< 4 MB)
    const bigJpegBytes = Buffer.alloc(MAX_PERSISTED_IMAGE_BYTES + 2048, 0xab);
    bigJpegBytes[0] = 0xff;
    bigJpegBytes[1] = 0xd8;
    bigJpegBytes[2] = 0xff;
    const bigJpegDataUrl = `data:image/jpeg;base64,${bigJpegBytes.toString('base64')}`;
    expect(
      validateUploadedImageDataUrl(bigJpegDataUrl, 'analyze').byteLength,
    ).toBeGreaterThan(MAX_PERSISTED_IMAGE_BYTES);
    expect(() =>
      validateUploadedImageDataUrl(bigJpegDataUrl, 'persist'),
    ).toThrow(ImageValidationError);

    // > 4 MB rejected in analyze mode
    const hugeBytes = Buffer.alloc(MAX_IMAGE_BYTES + 1024, 0xab);
    hugeBytes[0] = 0xff;
    hugeBytes[1] = 0xd8;
    hugeBytes[2] = 0xff;
    expect(() =>
      validateUploadedImageDataUrl(
        `data:image/jpeg;base64,${hugeBytes.toString('base64')}`,
        'analyze',
      ),
    ).toThrow(ImageValidationError);
  });

  it('uses rightmost Cloud Run IP in X-Forwarded-For to prevent rate-limit spoofing', () => {
    const spoofedHeaders = new Headers({
      'x-forwarded-for': '198.51.100.99, 203.0.113.42',
    });
    expect(getClientIdentifier(spoofedHeaders)).toBe('203.0.113.42');
  });

  it('blocks auto-VERIFIED when hiddenAttributes is empty, avoids substring false positives, and strips leaked clues', async () => {
    const noCluesItem = makeSecretItem('FOUND');
    noCluesItem.hiddenAttributes = [];

    const emptyClueEval = await evaluateVerificationSubmission({
      foundItem: noCluesItem,
      questions: [{ id: 'q1', prompt: 'Describe item' }],
      answers: [{ questionId: 'q1', answer: 'Black SoundCore earbuds' }],
    });
    expect(emptyClueEval.evaluation.verdict).toBe('NEEDS_REVIEW');

    // Whole-word matching prevents "red" matching "scared" and "lid" matching "solid"
    const clueItem = makeSecretItem('FOUND');
    clueItem.hiddenAttributes = ['Tiny red dot inside lid'];
    const falseMatchEval = await evaluateVerificationSubmission({
      foundItem: clueItem,
      questions: [{ id: 'q1', prompt: 'Describe mark' }],
      answers: [
        { questionId: 'q1', answer: 'I felt scared about my solid case' },
      ],
    });
    expect(falseMatchEval.evaluation.verdict).toBe('REJECTED');

    // Post-generation leak guard catches verbatim clue in Gemini output
    expect(
      containsLeakedClue('Does it have a tiny red dot inside lid?', [
        'Tiny red dot inside lid',
      ]),
    ).toBe(true);

    const spy = vi
      .spyOn(geminiClient, 'generateStructuredJsonWithGemini')
      .mockResolvedValueOnce({
        questions: [
          {
            id: 'q1',
            prompt: 'Does it have Tiny red dot inside lid?',
          },
          {
            id: 'q2',
            prompt: 'Where did you leave it in the library?',
          },
        ],
      });

    const qs = await generateVerificationQuestions({
      foundItem: clueItem,
      lostItem: makeSecretItem('LOST'),
    });
    expect(qs.questions[0]?.prompt).not.toContain('Tiny red dot inside lid');
    spy.mockRestore();
  });

  it('blocks javascript: and data: URLs in safeExternalUrl', () => {
    expect(safeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(safeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(safeExternalUrl('https://campus.edu/lost-found')).toBe(
      'https://campus.edu/lost-found',
    );
  });

  it('enforces sliding-window rate limits', () => {
    resetRateLimiter();
    expect(checkRateLimit('bucket:1', 2, 60_000, 1000).allowed).toBe(true);
    expect(checkRateLimit('bucket:1', 2, 60_000, 1001).allowed).toBe(true);
    const blocked = checkRateLimit('bucket:1', 2, 60_000, 1002);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
  });

  it('throws 409 ConflictError on illegal lifecycle state transitions', () => {
    expect(() =>
      assertValidStatusTransition('OPEN', 'HANDOFF_SCHEDULED', 'Match'),
    ).toThrow(ConflictError);

    expect(() =>
      assertValidStatusTransition('RECOVERED', 'VERIFIED', 'Match'),
    ).toThrow(ConflictError);

    expect(() =>
      assertValidStatusTransition('VERIFIED', 'HANDOFF_SCHEDULED', 'Match'),
    ).not.toThrow();
  });
});
