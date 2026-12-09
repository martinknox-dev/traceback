import { NextResponse } from 'next/server';
import { CreateItemRequestSchema } from '@/features/items/schemas';
import {
  listPublicItems,
  submitItemAndRunPipeline,
} from '@/server/agents/orchestrator';
import {
  enforceRateLimit,
  handleApiError,
} from '@/server/services/apiHelpers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const typeFilter = searchParams.get('type');
    const zoneFilter = searchParams.get('zoneId');

    let items = await listPublicItems();
    if (typeFilter === 'LOST' || typeFilter === 'FOUND') {
      items = items.filter((item) => item.type === typeFilter);
    }
    if (zoneFilter && zoneFilter !== 'ALL') {
      items = items.filter((item) => item.zoneId === zoneFilter);
    }

    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, 'GET /api/items');
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const limited = enforceRateLimit(request, 'create-item', 20, 60_000);
  if (limited) return limited;

  try {
    const body: unknown = await request.json();
    const parsed = CreateItemRequestSchema.parse(body);
    const result = await submitItemAndRunPipeline(parsed);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'POST /api/items');
  }
}
