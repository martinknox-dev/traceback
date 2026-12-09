import type { ItemStatus } from '@/features/items/schemas';

export class ConflictError extends Error {
  public readonly statusCode = 409;
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

const ALLOWED_TRANSITIONS: Record<ItemStatus, readonly ItemStatus[]> = {
  OPEN: ['MATCHED'],
  MATCHED: ['MATCHED', 'VERIFYING'],
  VERIFYING: ['VERIFYING', 'VERIFIED', 'MATCHED'],
  VERIFIED: ['HANDOFF_SCHEDULED', 'RECOVERED'],
  HANDOFF_SCHEDULED: ['HANDOFF_SCHEDULED', 'RECOVERED'],
  RECOVERED: [],
};

export function canTransitionStatus(
  from: ItemStatus,
  to: ItemStatus,
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function assertValidStatusTransition(
  from: ItemStatus,
  to: ItemStatus,
  entityLabel = 'Record',
): void {
  if (!canTransitionStatus(from, to)) {
    throw new ConflictError(
      `Invalid ${entityLabel} lifecycle transition from ${from} to ${to}.`,
    );
  }
}
