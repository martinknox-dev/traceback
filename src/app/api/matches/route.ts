import { NextResponse } from 'next/server';
import { ListMatchesQuerySchema } from '@/features/recovery/schemas';
import { listPublicMatches } from '@/server/agents/orchestrator';
import { handleApiError } from '@/server/services/apiHelpers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const query = ListMatchesQuerySchema.parse({
      zoneId: searchParams.get('zoneId') || undefined,
    });
    let matches = await listPublicMatches();

    if (query.zoneId && query.zoneId !== 'ALL') {
      matches = matches.filter(
        (m) =>
          m.lostItem.zoneId === query.zoneId ||
          m.foundItem.zoneId === query.zoneId,
      );
    }

    return NextResponse.json({ matches });
  } catch (error) {
    return handleApiError(error, 'GET /api/matches');
  }
}
