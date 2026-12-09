import { NextResponse } from 'next/server';
import { StartVerificationRequestSchema } from '@/features/verification/schemas';
import { startOwnershipVerification } from '@/server/agents/orchestrator';
import {
  enforceRateLimit,
  handleApiError,
  parseJsonBody,
} from '@/server/services/apiHelpers';

export const maxDuration = 30;

export async function POST(request: Request): Promise<NextResponse> {
  const limited = enforceRateLimit(request, 'verify-start', 20, 60_000);
  if (limited) return limited;

  try {
    const body = await parseJsonBody(request);
    const parsed = StartVerificationRequestSchema.parse(body);
    const result = await startOwnershipVerification(parsed);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'POST /api/verification/start');
  }
}
