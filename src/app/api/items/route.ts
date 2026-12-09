import { NextResponse } from 'next/server';
import {
  CreateItemRequestSchema,
  ListItemsQuerySchema,
} from '@/features/items/schemas';
import {
  listPublicItems,
  submitItemAndRunPipeline,
} from '@/server/agents/orchestrator';
import {
  enforceRateLimit,
  handleApiError,
  parseJsonBody,
  UPLOAD_MAX_JSON_BYTES,
} from '@/server/services/apiHelpers';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const query = ListItemsQuerySchema.parse({
      type: searchParams.get('type') || undefined,
      zoneId: searchParams.get('zoneId') || undefined,
    });

    let items = await listPublicItems();
    if (query.type) {
      items = items.filter((item) => item.type === query.type);
    }
    if (query.zoneId && query.zoneId !== 'ALL') {
      items = items.filter((item) => item.zoneId === query.zoneId);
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
    const body = await parseJsonBody(request, UPLOAD_MAX_JSON_BYTES);
    const parsed = CreateItemRequestSchema.parse(body);
    const result = await submitItemAndRunPipeline(parsed);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'POST /api/items');
  }
}
