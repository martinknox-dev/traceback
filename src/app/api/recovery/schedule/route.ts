import { NextResponse } from 'next/server';
import { ScheduleRecoveryRequestSchema } from '@/features/recovery/schemas';
import { scheduleItemRecovery } from '@/server/agents/orchestrator';
import {
  enforceRateLimit,
  handleApiError,
  parseJsonBody,
} from '@/server/services/apiHelpers';

export async function POST(request: Request): Promise<NextResponse> {
  const limited = enforceRateLimit(request, 'recovery-schedule', 20, 60_000);
  if (limited) return limited;

  try {
    const body = await parseJsonBody(request);
    const parsed = ScheduleRecoveryRequestSchema.parse(body);
    const match = await scheduleItemRecovery(parsed);
    return NextResponse.json({ match });
  } catch (error) {
    return handleApiError(error, 'POST /api/recovery/schedule');
  }
}
