import type { ItemRecord } from '@/features/items/schemas';
import type { MatchRecord } from '@/features/matching/schemas';
import type { NotificationRecord } from '@/features/notifications/schemas';
import type { VerificationSessionRecord } from '@/features/verification/schemas';
import type { DataRepository } from './itemRepository';
import { createSeedBundle } from './seedData';

export class MemoryRepository implements DataRepository {
  private items = new Map<string, ItemRecord>();
  private matches = new Map<string, MatchRecord>();
  private verifications = new Map<string, VerificationSessionRecord>();
  private notifications = new Map<string, NotificationRecord>();

  constructor(seed = true) {
    if (seed) {
      this.resetToSeed();
    }
  }

  public resetToSeed(): void {
    this.items.clear();
    this.matches.clear();
    this.verifications.clear();
    this.notifications.clear();
    const bundle = createSeedBundle();
    for (const item of bundle.items) {
      this.items.set(item.id, structuredClone(item));
    }
    for (const match of bundle.matches) {
      this.matches.set(match.id, structuredClone(match));
    }
    for (const notif of bundle.notifications) {
      this.notifications.set(notif.id, structuredClone(notif));
    }
  }

  async listItems(): Promise<ItemRecord[]> {
    return Array.from(this.items.values())
      .map((item) => structuredClone(item))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getItemById(id: string): Promise<ItemRecord | null> {
    const found = this.items.get(id);
    return found ? structuredClone(found) : null;
  }

  async saveItem(item: ItemRecord): Promise<ItemRecord> {
    this.items.set(item.id, structuredClone(item));
    return structuredClone(item);
  }

  async listMatches(): Promise<MatchRecord[]> {
    return Array.from(this.matches.values())
      .map((m) => structuredClone(m))
      .sort((a, b) => b.overallScore - a.overallScore);
  }

  async getMatchById(id: string): Promise<MatchRecord | null> {
    const found = this.matches.get(id);
    return found ? structuredClone(found) : null;
  }

  async saveMatch(match: MatchRecord): Promise<MatchRecord> {
    this.matches.set(match.id, structuredClone(match));
    return structuredClone(match);
  }

  async getVerificationSessionById(
    id: string,
  ): Promise<VerificationSessionRecord | null> {
    const found = this.verifications.get(id);
    return found ? structuredClone(found) : null;
  }

  async saveVerificationSession(
    session: VerificationSessionRecord,
  ): Promise<VerificationSessionRecord> {
    this.verifications.set(session.id, structuredClone(session));
    return structuredClone(session);
  }

  async listNotifications(): Promise<NotificationRecord[]> {
    return Array.from(this.notifications.values())
      .map((n) => structuredClone(n))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async saveNotification(
    notification: NotificationRecord,
  ): Promise<NotificationRecord> {
    this.notifications.set(notification.id, structuredClone(notification));
    return structuredClone(notification);
  }

  async markNotificationsRead(ids?: string[]): Promise<number> {
    let updated = 0;
    for (const [id, notif] of this.notifications.entries()) {
      if (!ids || ids.includes(id)) {
        if (!notif.read) {
          this.notifications.set(id, { ...notif, read: true });
          updated++;
        }
      }
    }
    return updated;
  }
}
