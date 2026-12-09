import { GoogleGenAI } from '@google/genai';
import type { z } from 'zod';
import { logEvent } from './logger';

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

export function getGeminiModelName(): string {
  return process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
}

export function isGeminiLive(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key.length > 10);
}

export function getAiMode(): 'gemini' | 'fallback' {
  return isGeminiLive() ? 'gemini' : 'fallback';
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
}

export async function generateStructuredJsonWithGemini<T>(
  req: GeminiJsonRequest<T>,
): Promise<T | null> {
  const client = getGeminiClient();
  if (!client) {
    return null;
  }

  try {
    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [{ text: req.prompt }];

    if (req.image) {
      parts.push({
        inlineData: {
          mimeType: req.image.mimeType,
          data: req.image.base64Data,
        },
      });
    }

    const response = await client.models.generateContent({
      model: getGeminiModelName(),
      contents: [{ role: 'user', parts }],
      config: {
        systemInstruction: req.systemInstruction,
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    });

    const rawText = response.text;
    if (!rawText) {
      logEvent('WARNING', 'GeminiClient', 'Empty response from Gemini');
      return null;
    }

    const cleaned = stripMarkdownJsonFence(rawText);
    const parsedJson: unknown = JSON.parse(cleaned);
    const validated = req.schema.safeParse(parsedJson);
    if (!validated.success) {
      logEvent('WARNING', 'GeminiClient', 'Gemini output failed Zod validation', {
        issues: validated.error.issues.map((i) => i.message),
      });
      return null;
    }

    return validated.data;
  } catch (error) {
    logEvent('WARNING', 'GeminiClient', 'Gemini request failed, falling back', {
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}
