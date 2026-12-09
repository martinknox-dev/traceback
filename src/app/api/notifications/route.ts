import { NextResponse } from 'next/server';
import { MarkNotificationsReadSchema } from '@/features/notifications/schemas';
import {
  listNotifications,
  markNotificationsRead,
} from '@/server/agents/orchestrator';
import { handleApiError, parseJsonBody } from '@/server/services/apiHelpers';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  try {
    const notifications = await listNotifications();
    return NextResponse.json({ notifications });
  } catch (error) {
    return handleApiError(error, 'GET /api/notifications');
  }
}

export async function PATCH(request: Request): Promise<NextResponse> {
  try {
    const body = await parseJsonBody(request);
    const parsed = MarkNotificationsReadSchema.parse(body);
    const updated = await markNotificationsRead(
      parsed.all ? undefined : parsed.ids,
    );
    const notifications = await listNotifications();
    return NextResponse.json({ updated, notifications });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/notifications');
  }
}
