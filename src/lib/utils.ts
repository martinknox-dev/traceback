import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function safeExternalUrl(url: string | undefined | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  if (typeof error === 'string' && error.trim().length > 0) {
    return error;
  }
  return 'An unexpected error occurred.';
}

export function clampScore(value: number, min = 0, max = 100): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const earthRadiusMeters = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusMeters * c);
}

const CODE_DIGITS = '0123456789';
const CODE_ALPHANUM = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomFromAlphabet(alphabet: string, length: number): string {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    const byte = bytes[i] ?? 0;
    out += alphabet[byte % alphabet.length] ?? '0';
  }
  return out;
}

export function generateHandoffCode(): string {
  const digits = randomFromAlphabet(CODE_DIGITS, 4);
  const suffix = randomFromAlphabet(CODE_ALPHANUM, 2);
  return `TB-${digits}-${suffix}`;
}

const ITEM_CATEGORY_LABELS: Record<string, string> = {
  ELECTRONICS: 'electronics',
  ID_CARDS: 'ID card',
  ACCESSORIES: 'accessory',
  BAGS: 'bag',
  BOTTLES: 'bottle',
  STATIONERY: 'stationery item',
  KEYS: 'keys',
  OTHER: 'campus item',
};

export function formatCategoryLabel(category: string): string {
  return (
    ITEM_CATEGORY_LABELS[category] ??
    category.toLowerCase().replaceAll('_', ' ')
  );
}

export const ITEM_STATUS_LABELS: Record<string, string> = {
  OPEN: 'Open',
  MATCHED: 'Matched',
  VERIFYING: 'Verifying',
  VERIFIED: 'Verified',
  HANDOFF_SCHEDULED: 'Pickup Scheduled',
  RECOVERED: 'Recovered',
};

export const VERIFICATION_VERDICT_LABELS: Record<string, string> = {
  VERIFIED: 'Verified Owner',
  NEEDS_REVIEW: 'Needs Desk Review',
  REJECTED: 'Declined',
};

export const NOTIFICATION_ROLE_LABELS: Record<string, string> = {
  OWNER: 'Owner Alert',
  FINDER: 'Finder Alert',
  BOTH: 'Owner & Finder',
};

export function formatStatusLabel(status: string): string {
  return ITEM_STATUS_LABELS[status] ?? status.toLowerCase().replaceAll('_', ' ');
}

export function formatVerdictLabel(verdict: string): string {
  return (
    VERIFICATION_VERDICT_LABELS[verdict] ??
    verdict.toLowerCase().replaceAll('_', ' ')
  );
}

export function formatRecipientRoleLabel(role: string): string {
  return NOTIFICATION_ROLE_LABELS[role] ?? role;
}
