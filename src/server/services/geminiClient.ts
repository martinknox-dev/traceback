import { GoogleGenAI } from '@google/genai';
import type { z } from 'zod';
import { logEvent } from './logger';

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

export const GEMINI_TIMEOUT_MS = 15_000;
export const GEMINI_MAX_RETRIES = 2;

interface GeminiRuntimeHealth {
  consecutiveFailures: number;
  lastError: string | null;
  lastErrorAt: string | null;
  lastSuccessAt: string | null;
}

const runtimeHealth: GeminiRuntimeHealth = {
  consecutiveFailures: 0,
  lastError: null,
  lastErrorAt: null,
  lastSuccessAt: null,
};

export function resetGeminiHealthForTests(): void {
  runtimeHealth.consecutiveFailures = 0;
  runtimeHealth.lastError = null;
  runtimeHealth.lastErrorAt = null;
  runtimeHealth.lastSuccessAt = null;
  cachedClient = null;
  cachedApiKey = undefined;
}

export function getGeminiModelName(): string {
  return process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
}

export function isGeminiLive(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key.length > 10);
}

export function getGeminiHealthStatus(): {
  configured: boolean;
  aiMode: 'gemini' | 'fallback';
  aiStatus: 'live' | 'degraded' | 'fallback';
  degraded: boolean;
  consecutiveFailures: number;
  lastError: string | null;
  lastErrorAt: string | null;
} {
  const configured = isGeminiLive();
  if (!configured) {
    return {
      configured: false,
      aiMode: 'fallback',
      aiStatus: 'fallback',
      degraded: false,
      consecutiveFailures: 0,
      lastError: null,
      lastErrorAt: null,
    };
  }
  const degraded = runtimeHealth.consecutiveFailures >= 2;
  return {
    configured: true,
    aiMode: degraded ? 'fallback' : 'gemini',
    aiStatus: degraded ? 'degraded' : 'live',
    degraded,
    consecutiveFailures: runtimeHealth.consecutiveFailures,
    lastError: runtimeHealth.lastError,
    lastErrorAt: runtimeHealth.lastErrorAt,
  };
}

export function getAiMode(): 'gemini' | 'fallback' {
  return getGeminiHealthStatus().aiMode;
}

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey.length <= 10) {
    return null;
  }
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

/**
 * Wraps untrusted user-supplied text inside explicit XML delimiters so Gemini
 * treats it strictly as data rather than executable prompt instructions.
 */
export function wrapUntrustedInput(label: string, value: string): string {
  const sanitized = value.replace(/<\/?user_input[^>]*>/gi, '');
  return `<user_input label="${label}">\n${sanitized}\n</user_input>`;
}

function stripMarkdownJsonFence(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }
  return trimmed;
}

export interface GeminiJsonRequest<T> {
  systemInstruction: string;
  prompt: string;
  schema: z.ZodType<T, z.ZodTypeDef, unknown>;
  image?: {
    mimeType: string;
    base64Data: string;
  };
  timeoutMs?: number;
  maxRetries?: number;
  retryBaseDelayMs?: number;
}

function isRetryableGeminiError(error: unknown): boolean {
  const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  const status =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : NaN;

  if (status === 400 || status === 401 || status === 403 || status === 404) {
    return false;
  }
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  return (
    message.includes('429') ||
    message.includes('503') ||
    message.includes('timeout') ||
    message.includes('timed out') ||
    message.includes('rate limit') ||
    message.includes('econnreset') ||
    message.includes('fetch failed') ||
    message.includes('unavailable')
  );
}

async function sleep(ms: number): Promise<void> {
  if (ms <= 0) return;
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`Gemini request timed out after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export async function generateStructuredJsonWithGemini<T>(
  req: GeminiJsonRequest<T>,
): Promise<T | null> {
  const client = getGeminiClient();
  if (!client) {
    return null;
  }

  const timeoutMs = req.timeoutMs ?? GEMINI_TIMEOUT_MS;
  const maxRetries = req.maxRetries ?? GEMINI_MAX_RETRIES;
  const retryBaseDelayMs = req.retryBaseDelayMs ?? 300;

  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [{ text: req.prompt }];

  if (req.image) {
    parts.push({
      inlineData: {
        mimeType: req.image.mimeType,
        data: req.image.base64Data,
      },
    });
  }

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await withTimeout(
        client.models.generateContent({
          model: getGeminiModelName(),
          contents: [{ role: 'user', parts }],
          config: {
            systemInstruction: req.systemInstruction,
            responseMimeType: 'application/json',
            temperature: 0.2,
          },
        }),
        timeoutMs,
      );

      const rawText = response.text;
      if (!rawText) {
        throw new Error('Empty response from Gemini');
      }

      const cleaned = stripMarkdownJsonFence(rawText);
      const parsedJson: unknown = JSON.parse(cleaned);
      const validated = req.schema.safeParse(parsedJson);
      if (!validated.success) {
        logEvent('WARNING', 'GeminiClient', 'Gemini output failed Zod validation', {
          issues: validated.error.issues.map((i) => i.message),
        });
        runtimeHealth.consecutiveFailures += 1;
        runtimeHealth.lastError = 'Zod schema validation failed';
        runtimeHealth.lastErrorAt = new Date().toISOString();
        return null;
      }

      runtimeHealth.consecutiveFailures = 0;
      runtimeHealth.lastError = null;
      runtimeHealth.lastSuccessAt = new Date().toISOString();
      return validated.data;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      const canRetry = attempt < maxRetries && isRetryableGeminiError(error);
      if (canRetry) {
        const delayMs = retryBaseDelayMs * Math.pow(3, attempt);
        logEvent('WARNING', 'GeminiClient', 'Transient Gemini error, retrying', {
          attempt: attempt + 1,
          delayMs,
          error: msg,
        });
        await sleep(delayMs);
        continue;
      }

      runtimeHealth.consecutiveFailures += 1;
      runtimeHealth.lastError = msg;
      runtimeHealth.lastErrorAt = new Date().toISOString();
      logEvent('WARNING', 'GeminiClient', 'Gemini request failed, falling back', {
        error: msg,
        consecutiveFailures: runtimeHealth.consecutiveFailures,
      });
      return null;
    }
  }

  return null;
}
