import { NextResponse } from 'next/server';
import { getRepository, getStorageMode } from '@/server/repositories/itemRepository';
import { getGeminiHealthStatus } from '@/server/services/geminiClient';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  const storage = getStorageMode();
  const storageHealthy =
    storage === 'firestore' ? await getRepository().ping() : true;
  const gemini = getGeminiHealthStatus();

  const status = storageHealthy ? 'ok' : 'degraded';
  return NextResponse.json(
    {
      status,
      service: 'traceback',
      storage,
      storageHealthy,
      aiMode: gemini.aiMode,
      aiStatus: gemini.aiStatus,
      timestamp: new Date().toISOString(),
    },
    { status: storageHealthy ? 200 : 503 },
  );
}
