import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { getErrorMessage } from '@/lib/utils';
import { AppError } from './errors';
import { logEvent } from './logger';
import { checkRateLimit, getClientIdentifier } from './rateLimiter';

export const DEFAULT_MAX_JSON_BYTES = 1_000_000; // 1 MB
export const UPLOAD_MAX_JSON_BYTES = 6_200_000; // ~6.2 MB for base64 image payloads

export async function parseJsonBody(
  request: Request,
  maxBytes = DEFAULT_MAX_JSON_BYTES,
): Promise<unknown> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      throw new AppError(
        413,
        `Request payload exceeds the ${Math.round(maxBytes / 1024)} KB limit.`,
        'PAYLOAD_TOO_LARGE',
      );
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    throw new AppError(400, 'Unable to read request body.', 'INVALID_BODY');
  }

  if (Buffer.byteLength(rawText, 'utf8') > maxBytes) {
    throw new AppError(
      413,
      `Request payload exceeds the ${Math.round(maxBytes / 1024)} KB limit.`,
      'PAYLOAD_TOO_LARGE',
    );
  }

  if (!rawText.trim()) {
    throw new AppError(400, 'Request body cannot be empty.', 'EMPTY_BODY');
  }

  try {
    return JSON.parse(rawText) as unknown;
  } catch {
    throw new AppError(400, 'Malformed JSON request body.', 'INVALID_JSON');
  }
}

export function enforceRateLimit(
  request: Request,
  bucket: string,
  limit = 25,
  windowMs = 60_000,
): NextResponse | null {
  const clientKey = `${bucket}:${getClientIdentifier(request.headers)}`;
  const result = checkRateLimit(clientKey, limit, windowMs);
  if (!result.allowed) {
    return NextResponse.json(
      {
        error: 'Rate limit exceeded. Please wait briefly before retrying.',
        resetAt: new Date(result.resetAt).toISOString(),
      },
      { status: 429 },
    );
  }
  return null;
}

export function handleApiError(error: unknown, component: string): NextResponse {
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: 'Validation failed',
        issues: error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      },
      { status: 400 },
    );
  }

  if (error instanceof AppError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.statusCode },
    );
  }

  const message = getErrorMessage(error);
  logEvent('ERROR', component, 'Unhandled API error', { error: message });
  return NextResponse.json(
    { error: 'Internal server error' },
    { status: 500 },
  );
}
