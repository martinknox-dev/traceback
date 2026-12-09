'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { CreateItemRequest, PublicItemDTO } from '@/features/items/schemas';
import type { IssuedRecoveryPass, PublicMatchDTO } from '@/features/matching/schemas';
import type { NotificationRecord } from '@/features/notifications/schemas';
import type {
  PublicVerificationSessionDTO,
  SubmitVerificationAnswer,
} from '@/features/verification/schemas';
import { apiRequest } from '@/lib/apiClient';
import { getErrorMessage } from '@/lib/utils';

export interface SystemHealthInfo {
  status: string;
  storage: 'firestore' | 'memory';
  storageHealthy?: boolean;
  aiMode: 'gemini' | 'fallback';
  aiStatus?: 'live' | 'degraded' | 'fallback';
}

export function useTraceBackWorkspace() {
  const [items, setItems] = useState<PublicItemDTO[]>([]);
  const [matches, setMatches] = useState<PublicMatchDTO[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [health, setHealth] = useState<SystemHealthInfo>({
    status: 'ok',
    storage: 'memory',
    aiMode: 'fallback',
    aiStatus: 'fallback',
  });
  const [loading, setLoading] = useState(true);
  const [liveStatusMessage, setLiveStatusMessage] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const refreshAll = useCallback(async (signal?: AbortSignal) => {
    try {
      const fetchOpts = { cache: 'no-store' as const, signal };
      const [healthRes, itemsRes, matchesRes, notifRes] = await Promise.allSettled([
        apiRequest<SystemHealthInfo>('/api/health', fetchOpts),
        apiRequest<{ items: PublicItemDTO[] }>('/api/items', fetchOpts),
        apiRequest<{ matches: PublicMatchDTO[] }>('/api/matches', fetchOpts),
        apiRequest<{ notifications: NotificationRecord[] }>(
          '/api/notifications',
          fetchOpts,
        ),
      ]);

      if (signal?.aborted) return;

      const failures: string[] = [];
      if (healthRes.status === 'fulfilled') {
        setHealth(healthRes.value);
      } else {
        failures.push(getErrorMessage(healthRes.reason));
      }

      if (itemsRes.status === 'fulfilled') {
        setItems(itemsRes.value.items);
      } else {
        failures.push(getErrorMessage(itemsRes.reason));
      }

      if (matchesRes.status === 'fulfilled') {
        setMatches(matchesRes.value.matches);
      } else {
        failures.push(getErrorMessage(matchesRes.reason));
      }

      if (notifRes.status === 'fulfilled') {
        setNotifications(notifRes.value.notifications);
      } else {
        failures.push(getErrorMessage(notifRes.reason));
      }

      if (failures.length > 0) {
        toast.error(failures[0] ?? 'Unable to load workspace data.');
      }
    } catch (error) {
      if ((error as { name?: string })?.name === 'AbortError') return;
      toast.error(getErrorMessage(error));
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    void refreshAll(controller.signal);
    return () => {
      controller.abort();
    };
  }, [refreshAll]);

  const submitNewItem = useCallback(
    async (payload: CreateItemRequest) => {
      const data = await apiRequest<{
        item: PublicItemDTO;
        newMatches: PublicMatchDTO[];
      }>('/api/items', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      await refreshAll();
      const matchCount = data.newMatches.length;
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
      const data = await apiRequest<{
        session: PublicVerificationSessionDTO;
      }>('/api/verification/start', {
        method: 'POST',
        body: JSON.stringify({ matchId }),
      });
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
      const data = await apiRequest<{
        session: PublicVerificationSessionDTO;
        match: PublicMatchDTO;
        issuedPass?: IssuedRecoveryPass;
      }>('/api/verification/submit', {
        method: 'POST',
        body: JSON.stringify({ sessionId, answers }),
      });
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
      return data;
    },
    [refreshAll],
  );

  const scheduleRecovery = useCallback(
    async (matchId: string, pickupDesk: string, pickupTime: string) => {
      const data = await apiRequest<{ match: PublicMatchDTO }>(
        '/api/recovery/schedule',
        {
          method: 'POST',
          body: JSON.stringify({ matchId, pickupDesk, pickupTime }),
        },
      );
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
      const data = await apiRequest<{ match: PublicMatchDTO }>(
        '/api/recovery/complete',
        {
          method: 'POST',
          body: JSON.stringify({ matchId, handoffCode, verifiedByStaff }),
        },
      );
      await refreshAll();
      const msg = 'Item handoff verified and marked RECOVERED.';
      setLiveStatusMessage(msg);
      toast.success(msg);
      return data.match;
    },
    [refreshAll],
  );

  const markNotificationsRead = useCallback(async (ids?: string[]) => {
    try {
      const data = await apiRequest<{ notifications: NotificationRecord[] }>(
        '/api/notifications',
        {
          method: 'PATCH',
          body: JSON.stringify(ids ? { ids } : { all: true }),
        },
      );
      setNotifications(data.notifications);
    } catch (error) {
      toast.error(getErrorMessage(error));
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
