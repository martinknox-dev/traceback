import type { ItemStatus } from '@/features/items/schemas';
import { AppError } from './errors';

export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, message, 'CONFLICT');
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
