import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { getErrorMessage } from '@/lib/utils';
import { BadRequestError, NotFoundError } from '@/server/agents/orchestrator';
import { ImageValidationError } from './imageValidator';
import { logEvent } from './logger';
import { checkRateLimit, getClientIdentifier } from './rateLimiter';
import { ConflictError } from './stateMachine';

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

  if (
    error instanceof ImageValidationError ||
    error instanceof BadRequestError
  ) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (error instanceof NotFoundError) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }

  if (error instanceof ConflictError) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }

  const message = getErrorMessage(error);
  logEvent('ERROR', component, 'Unhandled API error', { error: message });
  return NextResponse.json(
    { error: 'Internal server error' },
    { status: 500 },
  );
}
