import { NextResponse } from 'next/server';
import { AnalyzeImageRequestSchema } from '@/features/items/schemas';
import { analyzeItemIntake } from '@/server/agents/orchestrator';
import {
  enforceRateLimit,
  handleApiError,
  parseJsonBody,
  UPLOAD_MAX_JSON_BYTES,
} from '@/server/services/apiHelpers';

export const maxDuration = 30;

export async function POST(request: Request): Promise<NextResponse> {
  const limited = enforceRateLimit(request, 'analyze-item', 20, 60_000);
  if (limited) return limited;

  try {
    const body = await parseJsonBody(request, UPLOAD_MAX_JSON_BYTES);
    const parsed = AnalyzeImageRequestSchema.parse(body);
    const result = await analyzeItemIntake(parsed);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, 'POST /api/items/analyze');
  }
}
