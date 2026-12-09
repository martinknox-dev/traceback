import { NextResponse } from 'next/server';
import { listPublicMatches } from '@/server/agents/orchestrator';
import { handleApiError } from '@/server/services/apiHelpers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const zoneFilter = searchParams.get('zoneId');
    let matches = await listPublicMatches();

    if (zoneFilter && zoneFilter !== 'ALL') {
      matches = matches.filter(
        (m) =>
          m.lostItem.zoneId === zoneFilter || m.foundItem.zoneId === zoneFilter,
      );
    }

    return NextResponse.json({ matches });
  } catch (error) {
    return handleApiError(error, 'GET /api/matches');
  }
}
