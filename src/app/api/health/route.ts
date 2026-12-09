import { NextResponse } from 'next/server';
import { getStorageMode } from '@/server/repositories/itemRepository';
import { getAiMode } from '@/server/services/geminiClient';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  return NextResponse.json({
    status: 'ok',
    service: 'traceback',
    storage: getStorageMode(),
    aiMode: getAiMode(),
    timestamp: new Date().toISOString(),
  });
}
