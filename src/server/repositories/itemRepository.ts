import type { ItemRecord } from '@/features/items/schemas';
import type { MatchRecord } from '@/features/matching/schemas';
import type { NotificationRecord } from '@/features/notifications/schemas';
import type { VerificationSessionRecord } from '@/features/verification/schemas';
import { logEvent } from '@/server/services/logger';
import { FirestoreRepository } from './firestoreAdapter';
import { MemoryRepository } from './memoryAdapter';

export interface DataRepository {
  listItems(): Promise<ItemRecord[]>;
  getItemById(id: string): Promise<ItemRecord | null>;
  saveItem(item: ItemRecord): Promise<ItemRecord>;

  listMatches(): Promise<MatchRecord[]>;
  getMatchById(id: string): Promise<MatchRecord | null>;
  saveMatch(match: MatchRecord): Promise<MatchRecord>;
  runMatchTransaction<T>(
    matchId: string,
    fn: (
      current: MatchRecord | null,
    ) => Promise<{ matchToSave?: MatchRecord; result: T }>,
  ): Promise<T>;

  getVerificationSessionById(
    id: string,
  ): Promise<VerificationSessionRecord | null>;
  getOpenVerificationSessionByMatchId(
    matchId: string,
  ): Promise<VerificationSessionRecord | null>;
  saveVerificationSession(
    session: VerificationSessionRecord,
  ): Promise<VerificationSessionRecord>;

  listNotifications(): Promise<NotificationRecord[]>;
  saveNotification(notification: NotificationRecord): Promise<NotificationRecord>;
  markNotificationsRead(ids?: string[]): Promise<number>;

  ping(): Promise<boolean>;
}

const globalForRepo = globalThis as unknown as {
  __tracebackRepo?: DataRepository;
  __tracebackStorageMode?: 'firestore' | 'memory';
};

export function getStorageMode(): 'firestore' | 'memory' {
  const projectId =
    process.env.FIRESTORE_PROJECT_ID?.trim() ||
    process.env.GOOGLE_CLOUD_PROJECT?.trim();
  return projectId ? 'firestore' : 'memory';
}

export function getRepository(): DataRepository {
  if (!globalForRepo.__tracebackRepo) {
    const projectId =
      process.env.FIRESTORE_PROJECT_ID?.trim() ||
      process.env.GOOGLE_CLOUD_PROJECT?.trim();

    if (projectId && process.env.NODE_ENV !== 'test') {
      logEvent('INFO', 'RepositoryFactory', 'Using Google Cloud Firestore', {
        projectId,
      });
      globalForRepo.__tracebackRepo = new FirestoreRepository(projectId);
      globalForRepo.__tracebackStorageMode = 'firestore';
    } else {
      globalForRepo.__tracebackRepo = new MemoryRepository(true);
      globalForRepo.__tracebackStorageMode = 'memory';
    }
  }
  return globalForRepo.__tracebackRepo;
}

export function resetMemoryRepositoryForTests(): MemoryRepository {
  const repo = new MemoryRepository(true);
  globalForRepo.__tracebackRepo = repo;
  globalForRepo.__tracebackStorageMode = 'memory';
  return repo;
}
