import { NextResponse } from 'next/server';
import { CompleteRecoveryRequestSchema } from '@/features/recovery/schemas';
import { completeItemRecovery } from '@/server/agents/orchestrator';
import {
  enforceRateLimit,
  handleApiError,
  parseJsonBody,
} from '@/server/services/apiHelpers';

export async function POST(request: Request): Promise<NextResponse> {
  const limited = enforceRateLimit(request, 'recovery-complete', 20, 60_000);
  if (limited) return limited;

  try {
    const body = await parseJsonBody(request);
    const parsed = CompleteRecoveryRequestSchema.parse(body);
    const match = await completeItemRecovery(parsed);
    return NextResponse.json({ match });
  } catch (error) {
    return handleApiError(error, 'POST /api/recovery/complete');
  }
}
