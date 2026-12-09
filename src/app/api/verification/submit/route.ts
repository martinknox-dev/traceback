import { NextResponse } from 'next/server';
import { SubmitVerificationRequestSchema } from '@/features/verification/schemas';
import { submitOwnershipVerification } from '@/server/agents/orchestrator';
import {
  enforceRateLimit,
  handleApiError,
  parseJsonBody,
} from '@/server/services/apiHelpers';

export const maxDuration = 30;

export async function POST(request: Request): Promise<NextResponse> {
  const limited = enforceRateLimit(request, 'verify-submit', 20, 60_000);
  if (limited) return limited;

  try {
    const body = await parseJsonBody(request);
    const parsed = SubmitVerificationRequestSchema.parse(body);
    const result = await submitOwnershipVerification(parsed);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, 'POST /api/verification/submit');
  }
}
