import { Firestore } from '@google-cloud/firestore';
import type { ItemRecord } from '@/features/items/schemas';
import type { MatchRecord } from '@/features/matching/schemas';
import type { NotificationRecord } from '@/features/notifications/schemas';
import type { VerificationSessionRecord } from '@/features/verification/schemas';
import { logEvent } from '@/server/services/logger';
import type { DataRepository } from './itemRepository';
import { createSeedBundle } from './seedData';

const COLLECTIONS = {
  items: 'traceback_items',
  matches: 'traceback_matches',
  verifications: 'traceback_verifications',
  notifications: 'traceback_notifications',
} as const;

export interface ServiceAccountCredentials {
  client_email: string;
  private_key: string;
  project_id?: string;
}

export function parseServiceAccountFromEnv(
  rawValue = process.env.GOOGLE_SERVICE_ACCOUNT_JSON,
): ServiceAccountCredentials | undefined {
  let trimmed = rawValue?.trim();
  if (!trimmed) return undefined;

  // Strip accidental wrapping quotes from env-var UI pastes
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }

  let jsonText = trimmed;
  if (!trimmed.startsWith('{')) {
    try {
      jsonText = Buffer.from(trimmed, 'base64').toString('utf8');
    } catch {
      throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON is neither valid JSON nor base64.');
    }
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON contains invalid JSON.');
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    typeof (parsed as { client_email?: unknown }).client_email !== 'string' ||
    typeof (parsed as { private_key?: unknown }).private_key !== 'string'
  ) {
    throw new Error(
      'GOOGLE_SERVICE_ACCOUNT_JSON must contain client_email and private_key.',
    );
  }

  const creds = parsed as ServiceAccountCredentials;
  return {
    client_email: creds.client_email,
    private_key: creds.private_key.replace(/\\n/g, '\n'),
    ...(typeof creds.project_id === 'string' ? { project_id: creds.project_id } : {}),
  };
}

export class FirestoreRepository implements DataRepository {
  private readonly db: Firestore;
  private seededCheckPromise: Promise<void> | null = null;

  constructor(projectId: string) {
    const credentials = parseServiceAccountFromEnv();
    this.db = new Firestore({
      projectId,
      ignoreUndefinedProperties: true,
      ...(credentials
        ? {
            credentials: {
              client_email: credentials.client_email,
              private_key: credentials.private_key,
            },
          }
        : {}),
    });
  }

  private async ensureSeeded(): Promise<void> {
    if (!this.seededCheckPromise) {
      this.seededCheckPromise = (async () => {
        try {
          const snapshot = await this.db
            .collection(COLLECTIONS.items)
            .limit(1)
            .get();
          if (snapshot.empty) {
            const bundle = createSeedBundle();
            const batch = this.db.batch();
            for (const item of bundle.items) {
              batch.set(this.db.collection(COLLECTIONS.items).doc(item.id), item);
            }
            for (const match of bundle.matches) {
              batch.set(
                this.db.collection(COLLECTIONS.matches).doc(match.id),
                match,
              );
            }
            for (const notif of bundle.notifications) {
              batch.set(
                this.db.collection(COLLECTIONS.notifications).doc(notif.id),
                notif,
              );
            }
            await batch.commit();
            logEvent('INFO', 'FirestoreRepository', 'Seeded initial demo dataset');
          }
        } catch (error) {
          this.seededCheckPromise = null;
          logEvent('WARNING', 'FirestoreRepository', 'Seed check skipped', {
            error: error instanceof Error ? error.message : String(error),
          });
        }
      })();
    }
    await this.seededCheckPromise;
  }

  async listItems(): Promise<ItemRecord[]> {
    await this.ensureSeeded();
    const snap = await this.db
      .collection(COLLECTIONS.items)
      .orderBy('createdAt', 'desc')
      .get();
    return snap.docs.map((doc) => doc.data() as ItemRecord);
  }

  async getItemById(id: string): Promise<ItemRecord | null> {
    await this.ensureSeeded();
    const doc = await this.db.collection(COLLECTIONS.items).doc(id).get();
    return doc.exists ? (doc.data() as ItemRecord) : null;
  }

  async saveItem(item: ItemRecord): Promise<ItemRecord> {
    await this.db.collection(COLLECTIONS.items).doc(item.id).set(item);
    return item;
  }

  async listMatches(): Promise<MatchRecord[]> {
    await this.ensureSeeded();
    const snap = await this.db
      .collection(COLLECTIONS.matches)
      .orderBy('overallScore', 'desc')
      .get();
    return snap.docs.map((doc) => doc.data() as MatchRecord);
  }

  async getMatchById(id: string): Promise<MatchRecord | null> {
    await this.ensureSeeded();
    const doc = await this.db.collection(COLLECTIONS.matches).doc(id).get();
    return doc.exists ? (doc.data() as MatchRecord) : null;
  }

  async saveMatch(match: MatchRecord): Promise<MatchRecord> {
    await this.db.collection(COLLECTIONS.matches).doc(match.id).set(match);
    return match;
  }

  async runMatchTransaction<T>(
    matchId: string,
    fn: (
      current: MatchRecord | null,
    ) => Promise<{ matchToSave?: MatchRecord; result: T }>,
  ): Promise<T> {
    await this.ensureSeeded();
    const matchRef = this.db.collection(COLLECTIONS.matches).doc(matchId);
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(matchRef);
      const current = snap.exists ? (snap.data() as MatchRecord) : null;
      const { matchToSave, result } = await fn(current);
      if (matchToSave) {
        tx.set(matchRef, matchToSave);
      }
      return result;
    });
  }

  async getVerificationSessionById(
    id: string,
  ): Promise<VerificationSessionRecord | null> {
    const doc = await this.db
      .collection(COLLECTIONS.verifications)
      .doc(id)
      .get();
    return doc.exists ? (doc.data() as VerificationSessionRecord) : null;
  }

  async getOpenVerificationSessionByMatchId(
    matchId: string,
  ): Promise<VerificationSessionRecord | null> {
    const snap = await this.db
      .collection(COLLECTIONS.verifications)
      .where('matchId', '==', matchId)
      .get();
    const openSessions = snap.docs
      .map((d) => d.data() as VerificationSessionRecord)
      .filter((s) => !s.evaluation)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return openSessions[0] ?? null;
  }

  async saveVerificationSession(
    session: VerificationSessionRecord,
  ): Promise<VerificationSessionRecord> {
    await this.db
      .collection(COLLECTIONS.verifications)
      .doc(session.id)
      .set(session);
    return session;
  }

  async listNotifications(): Promise<NotificationRecord[]> {
    await this.ensureSeeded();
    const snap = await this.db
      .collection(COLLECTIONS.notifications)
      .orderBy('createdAt', 'desc')
      .limit(50)
      .get();
    return snap.docs.map((doc) => doc.data() as NotificationRecord);
  }

  async saveNotification(
    notification: NotificationRecord,
  ): Promise<NotificationRecord> {
    await this.db
      .collection(COLLECTIONS.notifications)
      .doc(notification.id)
      .set(notification);
    return notification;
  }

  async markNotificationsRead(ids?: string[]): Promise<number> {
    const notifications = await this.listNotifications();
    const targets = notifications.filter(
      (n) => !n.read && (!ids || ids.includes(n.id)),
    );
    if (targets.length === 0) return 0;

    const batch = this.db.batch();
    for (const notif of targets) {
      batch.update(this.db.collection(COLLECTIONS.notifications).doc(notif.id), {
        read: true,
      });
    }
    await batch.commit();
    return targets.length;
  }

  async ping(): Promise<boolean> {
    try {
      await this.db.collection(COLLECTIONS.items).limit(1).get();
      return true;
    } catch (error) {
      logEvent('ERROR', 'FirestoreRepository', 'Firestore health ping failed', {
        error: error instanceof Error ? error.message : String(error),
      });
      return false;
    }
  }
}
