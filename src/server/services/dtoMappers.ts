import type { ItemRecord, PublicItemDTO } from '@/features/items/schemas';
import type { MatchRecord, PublicMatchDTO } from '@/features/matching/schemas';
import type {
  PublicVerificationSessionDTO,
  VerificationSessionRecord,
} from '@/features/verification/schemas';

/**
 * Strips server-only anti-fraud clues (`hiddenAttributes`) and private contact info
 * before returning item records to any public API consumer.
 */
export function toPublicItemDTO(item: ItemRecord): PublicItemDTO {
  const {
    hiddenAttributes,
    contactHint: _contactHint,
    ...publicFields
  } = item;
  void _contactHint;

  return {
    ...publicFields,
    hasHiddenClues: hiddenAttributes.length > 0,
  };
}

export function toPublicMatchDTO(
  match: MatchRecord,
  lostItem: ItemRecord,
  foundItem: ItemRecord,
): PublicMatchDTO {
  return {
    ...match,
    lostItem: toPublicItemDTO(lostItem),
    foundItem: toPublicItemDTO(foundItem),
  };
}

export function toPublicVerificationSessionDTO(
  session: VerificationSessionRecord,
): PublicVerificationSessionDTO {
  const { submittedAnswers: _submittedAnswers, ...publicFields } = session;
  void _submittedAnswers;
  return publicFields;
}
