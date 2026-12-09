import type { AgentTraceStep, ItemRecord } from '@/features/items/schemas';
import type { MatchRecord, RecoveryHandoff } from '@/features/matching/schemas';
import type { NotificationRecord } from '@/features/notifications/schemas';
import { buildQrSvgString } from '@/lib/qrSvg';
import { generateHandoffCode } from '@/lib/utils';

export function buildNotification(params: {
  type: NotificationRecord['type'];
  recipientRole: NotificationRecord['recipientRole'];
  title: string;
  message: string;
  matchId?: string;
  itemId?: string;
}): NotificationRecord {
  return {
    id: `notif-${globalThis.crypto.randomUUID().slice(0, 8)}`,
    type: params.type,
    recipientRole: params.recipientRole,
    title: params.title,
    message: params.message,
    matchId: params.matchId,
    itemId: params.itemId,
    read: false,
    createdAt: new Date().toISOString(),
  };
}

export function issueRecoveryHandoffPass(matchId: string): {
  handoff: RecoveryHandoff;
  traceStep: AgentTraceStep;
} {
  const start = Date.now();
  const handoffCode = generateHandoffCode();
  const qrPayload = JSON.stringify({
    service: 'TraceBack',
    matchId,
    code: handoffCode,
    issuedAt: new Date().toISOString(),
  });
  const qrSvg = buildQrSvgString(qrPayload);

  return {
    handoff: {
      handoffCode,
      qrPayload,
      qrSvg,
    },
    traceStep: {
      agentName: 'RecoveryCoordinatorAgent',
      action: 'Issue cryptographic recovery handoff pass & QR',
      status: 'COMPLETED',
      durationMs: Math.max(1, Date.now() - start),
      summary: `Generated one-time handoff code ${handoffCode} and scannable SVG QR pass.`,
      timestamp: new Date().toISOString(),
    },
  };
}

export function coordinateMatchNotifications(
  matches: MatchRecord[],
  lostItemLookup: (id: string) => ItemRecord | undefined,
): NotificationRecord[] {
  return matches.map((match) => {
    const lost = lostItemLookup(match.lostItemId);
    return buildNotification({
      type: 'MATCH_DETECTED',
      recipientRole: 'BOTH',
      title: `${match.overallScore}% Match Detected`,
      message: `Matching Detective paired "${lost?.title ?? 'Reported Item'}" with a found-item candidate. Ready for ownership verification.`,
      matchId: match.id,
      itemId: match.lostItemId,
    });
  });
}

export function createScheduleTraceStep(
  pickupDesk: string,
  pickupTime: string,
): AgentTraceStep {
  return {
    agentName: 'RecoveryCoordinatorAgent',
    action: 'Schedule safe campus desk handoff',
    status: 'COMPLETED',
    durationMs: 4,
    summary: `Scheduled pickup at ${pickupDesk} (${pickupTime}).`,
    timestamp: new Date().toISOString(),
  };
}

export function createCompletionTraceStep(
  handoffCode: string,
  verifiedByStaff: string,
): AgentTraceStep {
  return {
    agentName: 'RecoveryCoordinatorAgent',
    action: 'Verify handoff code & close recovery lifecycle',
    status: 'COMPLETED',
    durationMs: 5,
    summary: `Code ${handoffCode} confirmed by ${verifiedByStaff}. Item marked RECOVERED.`,
    timestamp: new Date().toISOString(),
  };
}
