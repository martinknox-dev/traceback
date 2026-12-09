import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const mockGenerateContent = vi.fn();

vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn(() => ({
    models: {
      generateContent: mockGenerateContent,
    },
  })),
}));

import {
  generateStructuredJsonWithGemini,
  getGeminiHealthStatus,
  resetGeminiHealthForTests,
} from '@/server/services/geminiClient';

const SampleSchema = z.object({
  category: z.string(),
  confidence: z.number(),
});

describe('geminiClient (@google/genai wrapper)', () => {
  const originalKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    resetGeminiHealthForTests();
    process.env.GEMINI_API_KEY = 'AIzaSyFakeKeyForTestingOnly123456';
  });

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
  });

  it('parses markdown-fenced structured JSON and passes inlineData image parts', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: '```json\n{"category":"ELECTRONICS","confidence":92}\n```',
    });

    const result = await generateStructuredJsonWithGemini({
      systemInstruction: 'Extract attributes',
      prompt: 'Analyze earbuds',
      schema: SampleSchema,
      image: { mimeType: 'image/webp', base64Data: 'AAAA' },
    });

    expect(result).toEqual({ category: 'ELECTRONICS', confidence: 92 });
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
    const callArg = mockGenerateContent.mock.calls[0]?.[0];
    expect(callArg.contents[0].parts).toHaveLength(2);
    expect(callArg.contents[0].parts[1].inlineData).toEqual({
      mimeType: 'image/webp',
      data: 'AAAA',
    });
    expect(getGeminiHealthStatus().aiStatus).toBe('live');
  });

  it('retries transient 429/503 errors and succeeds on retry', async () => {
    mockGenerateContent
      .mockRejectedValueOnce(Object.assign(new Error('429 Too Many Requests'), { status: 429 }))
      .mockResolvedValueOnce({
        text: '{"category":"BOTTLES","confidence":88}',
      });

    const result = await generateStructuredJsonWithGemini({
      systemInstruction: 'Extract',
      prompt: 'Bottle',
      schema: SampleSchema,
      maxRetries: 2,
      retryBaseDelayMs: 0,
    });

    expect(result).toEqual({ category: 'BOTTLES', confidence: 88 });
    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
    expect(getGeminiHealthStatus().consecutiveFailures).toBe(0);
  });

  it('enforces timeout and tracks degraded runtime health after consecutive failures', async () => {
    mockGenerateContent.mockImplementation(
      () => new Promise(() => {}), // Never resolves
    );

    const first = await generateStructuredJsonWithGemini({
      systemInstruction: 'Extract',
      prompt: 'Timeout test 1',
      schema: SampleSchema,
      timeoutMs: 15,
      maxRetries: 0,
    });
    expect(first).toBeNull();
    expect(getGeminiHealthStatus().degraded).toBe(false);

    mockGenerateContent.mockResolvedValueOnce({ text: 'not valid json {{{' });
    const second = await generateStructuredJsonWithGemini({
      systemInstruction: 'Extract',
      prompt: 'Malformed JSON test 2',
      schema: SampleSchema,
      maxRetries: 0,
    });
    expect(second).toBeNull();

    const health = getGeminiHealthStatus();
    expect(health.degraded).toBe(true);
    expect(health.aiMode).toBe('fallback');
    expect(health.aiStatus).toBe('degraded');
    expect(health.consecutiveFailures).toBe(2);
  });
});
