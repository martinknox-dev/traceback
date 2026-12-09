import { NextResponse } from 'next/server';
import { GetActiveVerificationQuerySchema } from '@/features/verification/schemas';
import { getActiveVerificationSession } from '@/server/agents/orchestrator';
import { handleApiError } from '@/server/services/apiHelpers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = GetActiveVerificationQuerySchema.parse({
      matchId: searchParams.get('matchId') ?? '',
    });
    const activeSession = await getActiveVerificationSession(parsed.matchId);
    return NextResponse.json({ session: activeSession });
  } catch (error) {
    return handleApiError(error, 'GET /api/verification');
  }
}
