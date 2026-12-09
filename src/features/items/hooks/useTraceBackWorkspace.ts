'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import type { CreateItemRequest, PublicItemDTO } from '@/features/items/schemas';
import type { IssuedRecoveryPass, PublicMatchDTO } from '@/features/matching/schemas';
import type { NotificationRecord } from '@/features/notifications/schemas';
import type {
  PublicVerificationSessionDTO,
  SubmitVerificationAnswer,
} from '@/features/verification/schemas';
import { getErrorMessage } from '@/lib/utils';

export interface SystemHealthInfo {
  status: string;
  storage: 'firestore' | 'memory';
  aiMode: 'gemini' | 'fallback';
}

export function useTraceBackWorkspace() {
  const [items, setItems] = useState<PublicItemDTO[]>([]);
  const [matches, setMatches] = useState<PublicMatchDTO[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [health, setHealth] = useState<SystemHealthInfo>({
    status: 'ok',
    storage: 'memory',
    aiMode: 'fallback',
  });
  const [loading, setLoading] = useState(true);
  const [liveStatusMessage, setLiveStatusMessage] = useState('');

  const refreshAll = useCallback(async () => {
    try {
      const [healthRes, itemsRes, matchesRes, notifRes] = await Promise.all([
        fetch('/api/health', { cache: 'no-store' }),
        fetch('/api/items', { cache: 'no-store' }),
        fetch('/api/matches', { cache: 'no-store' }),
        fetch('/api/notifications', { cache: 'no-store' }),
      ]);

      if (healthRes.ok) {
        const healthData = (await healthRes.json()) as SystemHealthInfo;
        setHealth(healthData);
      }
      if (itemsRes.ok) {
        const itemsData = (await itemsRes.json()) as { items: PublicItemDTO[] };
        setItems(itemsData.items);
      }
      if (matchesRes.ok) {
        const matchesData = (await matchesRes.json()) as {
          matches: PublicMatchDTO[];
        };
        setMatches(matchesData.matches);
      }
      if (notifRes.ok) {
        const notifData = (await notifRes.json()) as {
          notifications: NotificationRecord[];
        };
        setNotifications(notifData.notifications);
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const submitNewItem = useCallback(
    async (payload: CreateItemRequest) => {
      const res = await fetch('/api/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        item?: PublicItemDTO;
        newMatches?: PublicMatchDTO[];
        error?: string;
      };
      if (!res.ok || !data.item) {
        throw new Error(data.error || 'Failed to submit report.');
      }

      await refreshAll();
      const matchCount = data.newMatches?.length ?? 0;
      const summaryMsg =
        matchCount > 0
          ? `Report filed and Matching Detective found ${matchCount} candidate match(es).`
          : 'Report filed. Matching Detective is monitoring future submissions.';
      setLiveStatusMessage(summaryMsg);
      toast.success(summaryMsg);
      return data;
    },
    [refreshAll],
  );

  const startVerification = useCallback(
    async (matchId: string): Promise<PublicVerificationSessionDTO> => {
      const res = await fetch('/api/verification/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matchId }),
      });
      const data = (await res.json()) as {
        session?: PublicVerificationSessionDTO;
        error?: string;
      };
      if (!res.ok || !data.session) {
        throw new Error(data.error || 'Unable to start ownership verification.');
      }
      await refreshAll();
      setLiveStatusMessage('Verification Agent generated ownership questions.');
      return data.session;
    },
    [refreshAll],
  );

  const submitVerification = useCallback(
    async (
      sessionId: string,
      answers: SubmitVerificationAnswer[],
    ): Promise<{
      session: PublicVerificationSessionDTO;
      match: PublicMatchDTO;
      issuedPass?: IssuedRecoveryPass;
    }> => {
      const res = await fetch('/api/verification/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, answers }),
      });
      const data = (await res.json()) as {
        session?: PublicVerificationSessionDTO;
        match?: PublicMatchDTO;
        issuedPass?: IssuedRecoveryPass;
        error?: string;
      };
      if (!res.ok || !data.session || !data.match) {
        throw new Error(data.error || 'Failed to evaluate verification.');
      }
      await refreshAll();
      const verdict = data.session.evaluation?.verdict ?? 'NEEDS_REVIEW';
      const score = data.session.evaluation?.confidenceScore ?? 0;
      const msg = `Verification verdict: ${verdict} (${score}% confidence).`;
      setLiveStatusMessage(msg);
      if (verdict === 'VERIFIED') {
        toast.success(msg);
      } else if (verdict === 'NEEDS_REVIEW') {
        toast.info(msg);
      } else {
        toast.error(msg);
      }
      return {
        session: data.session,
        match: data.match,
        ...(data.issuedPass ? { issuedPass: data.issuedPass } : {}),
      };
    },
    [refreshAll],
  );

  const scheduleRecovery = useCallback(
    async (matchId: string, pickupDesk: string, pickupTime: string) => {
      const res = await fetch('/api/recovery/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matchId, pickupDesk, pickupTime }),
      });
      const data = (await res.json()) as {
        match?: PublicMatchDTO;
        error?: string;
      };
      if (!res.ok || !data.match) {
        throw new Error(data.error || 'Failed to schedule pickup.');
      }
      await refreshAll();
      const msg = `Pickup scheduled at ${pickupDesk}.`;
      setLiveStatusMessage(msg);
      toast.success(msg);
      return data.match;
    },
    [refreshAll],
  );

  const completeRecovery = useCallback(
    async (matchId: string, handoffCode: string, verifiedByStaff: string) => {
      const res = await fetch('/api/recovery/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matchId, handoffCode, verifiedByStaff }),
      });
      const data = (await res.json()) as {
        match?: PublicMatchDTO;
        error?: string;
      };
      if (!res.ok || !data.match) {
        throw new Error(data.error || 'Failed to complete recovery handoff.');
      }
      await refreshAll();
      const msg = 'Item handoff verified and marked RECOVERED.';
      setLiveStatusMessage(msg);
      toast.success(msg);
      return data.match;
    },
    [refreshAll],
  );

  const markNotificationsRead = useCallback(async (ids?: string[]) => {
    const res = await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ids ? { ids } : { all: true }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        notifications: NotificationRecord[];
      };
      setNotifications(data.notifications);
    }
  }, []);

  return {
    items,
    matches,
    notifications,
    health,
    loading,
    liveStatusMessage,
    refreshAll,
    submitNewItem,
    startVerification,
    submitVerification,
    scheduleRecovery,
    completeRecovery,
    markNotificationsRead,
  };
}
