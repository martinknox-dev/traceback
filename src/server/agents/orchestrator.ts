import type {
  AnalyzeImageRequest,
  CreateItemRequest,
  ItemRecord,
  PublicItemDTO,
  VisionAnalysisResult,
} from '@/features/items/schemas';
import type { IssuedRecoveryPass, PublicMatchDTO } from '@/features/matching/schemas';
import type { NotificationRecord } from '@/features/notifications/schemas';
import type {
  CompleteRecoveryRequest,
  ScheduleRecoveryRequest,
} from '@/features/recovery/schemas';
import type {
  PublicVerificationSessionDTO,
  StartVerificationRequest,
  SubmitVerificationRequest,
  VerificationSessionRecord,
} from '@/features/verification/schemas';
import { getRepository } from '@/server/repositories/itemRepository';
import { buildCategoryPlaceholderSvg } from '@/server/repositories/seedData';
import {
  toPublicItemDTO,
  toPublicMatchDTO,
  toPublicVerificationSessionDTO,
} from '@/server/services/dtoMappers';
import { AppError } from '@/server/services/errors';
import {
  type ValidatedImage,
  validateUploadedImageDataUrl,
} from '@/server/services/imageValidator';
import { logEvent } from '@/server/services/logger';
import {
  assertValidStatusTransition,
  ConflictError,
} from '@/server/services/stateMachine';
import { runIntakeVisionAgent } from './intakeVisionAgent';
import { runMatchingDetectiveAgent } from './matchingDetectiveAgent';
import {
  buildNotification,
  coordinateMatchNotifications,
  createCompletionTraceStep,
  createScheduleTraceStep,
  issueRecoveryHandoffPass,
  verifyHandoffCodeHash,
} from './recoveryCoordinatorAgent';
import {
  evaluateVerificationSubmission,
  generateVerificationQuestions,
} from './verificationAgent';

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(404, message, 'NOT_FOUND');
    this.name = 'NotFoundError';
  }
}

export class BadRequestError extends AppError {
  constructor(message: string) {
    super(400, message, 'BAD_REQUEST');
    this.name = 'BadRequestError';
  }
}

export async function analyzeItemIntake(req: AnalyzeImageRequest): Promise<{
  analysis: VisionAnalysisResult;
  aiEngine: 'gemini' | 'fallback';
}> {
  let validatedImage: ValidatedImage | undefined;
  if (req.imageDataUrl) {
    validatedImage = validateUploadedImageDataUrl(req.imageDataUrl, 'analyze');
  }

  const result = await runIntakeVisionAgent({
    type: req.type,
    description: req.description,
    image: validatedImage,
  });

  return {
    analysis: result.analysis,
    aiEngine: result.aiEngine,
  };
}

export async function submitItemAndRunPipeline(
  req: CreateItemRequest,
): Promise<{
  item: PublicItemDTO;
  newMatches: PublicMatchDTO[];
}> {
  const repo = getRepository();
  let validatedImage: ValidatedImage | undefined;
  if (req.imageDataUrl) {
    validatedImage = validateUploadedImageDataUrl(req.imageDataUrl, 'persist');
  }

  const intake = await runIntakeVisionAgent({
    type: req.type,
    description: req.description,
    image: validatedImage,
  });

  const now = new Date().toISOString();
  const occurredIso = new Date(req.occurredAt).toISOString();
  const mergedHidden =
    req.hiddenAttributes.length > 0
      ? req.hiddenAttributes
      : intake.analysis.hiddenAttributes;

  const newItem: ItemRecord = {
    id: `item-${globalThis.crypto.randomUUID().slice(0, 8)}`,
    type: req.type,
    status: 'OPEN',
    title: req.title || intake.analysis.title,
    description: req.description,
    publicSummary:
      intake.analysis.publicSummary || req.description.slice(0, 220),
    category: req.category,
    zoneId: req.zoneId,
    occurredAt: occurredIso,
    createdAt: now,
    updatedAt: now,
    primaryColors:
      req.primaryColors.length > 0
        ? req.primaryColors
        : intake.analysis.primaryColors,
    brandOrModel: req.brandOrModel || intake.analysis.brandOrModel,
    semanticTags:
      req.semanticTags.length > 0
        ? req.semanticTags
        : intake.analysis.semanticTags,
    hiddenAttributes: mergedHidden,
    contactHint: req.contactHint || 'Campus Portal User',
    imageDataUrl:
      validatedImage?.dataUrl || buildCategoryPlaceholderSvg(req.category),
    aiEngine: intake.aiEngine,
    agentTrace: [intake.traceStep],
  };

  await repo.saveItem(newItem);

  const [allItems, existingMatches] = await Promise.all([
    repo.listItems(),
    repo.listMatches(),
  ]);

  const matchingResult = await runMatchingDetectiveAgent({
    newItem,
    candidatePool: allItems,
    existingMatches,
  });

  const itemById = new Map(allItems.map((i) => [i.id, i]));
  itemById.set(newItem.id, newItem);

  if (matchingResult.matches.length > 0) {
    newItem.status = 'MATCHED';
    newItem.agentTrace = [...newItem.agentTrace, matchingResult.traceStep];
    newItem.updatedAt = new Date().toISOString();

    const writes: Promise<unknown>[] = [repo.saveItem(newItem)];
    const updatedCounterpartIds = new Set<string>();

    for (const match of matchingResult.matches) {
      writes.push(repo.saveMatch(match));
      const counterpartId =
        newItem.type === 'LOST' ? match.foundItemId : match.lostItemId;
      const counterpart = itemById.get(counterpartId);
      if (
        counterpart &&
        counterpart.status === 'OPEN' &&
        !updatedCounterpartIds.has(counterpart.id)
      ) {
        updatedCounterpartIds.add(counterpart.id);
        counterpart.status = 'MATCHED';
        counterpart.updatedAt = new Date().toISOString();
        writes.push(repo.saveItem(counterpart));
      }
    }

    const notifs = coordinateMatchNotifications(
      matchingResult.matches,
      (id) => itemById.get(id),
    );
    for (const notif of notifs) {
      writes.push(repo.saveNotification(notif));
    }

    await Promise.all(writes);
  }

  logEvent('INFO', 'Orchestrator', 'Processed new item intake and matching', {
    itemId: newItem.id,
    type: newItem.type,
    matchesCreated: matchingResult.matches.length,
  });

  const publicMatches: PublicMatchDTO[] = matchingResult.matches
    .map((m) => {
      const lost = itemById.get(m.lostItemId);
      const found = itemById.get(m.foundItemId);
      if (!lost || !found) return null;
      return toPublicMatchDTO(m, lost, found);
    })
    .filter((m): m is PublicMatchDTO => m !== null);

  return {
    item: toPublicItemDTO(newItem),
    newMatches: publicMatches,
  };
}

export async function listPublicItems(): Promise<PublicItemDTO[]> {
  const repo = getRepository();
  const items = await repo.listItems();
  return items.map(toPublicItemDTO);
}

export async function listPublicMatches(): Promise<PublicMatchDTO[]> {
  const repo = getRepository();
  const [matches, items] = await Promise.all([
    repo.listMatches(),
    repo.listItems(),
  ]);
  const itemMap = new Map(items.map((i) => [i.id, i]));

  return matches
    .map((match) => {
      const lost = itemMap.get(match.lostItemId);
      const found = itemMap.get(match.foundItemId);
      if (!lost || !found) return null;
      return toPublicMatchDTO(match, lost, found);
    })
    .filter((m): m is PublicMatchDTO => m !== null);
}

export async function getActiveVerificationSession(matchId: string): Promise<{
  sessionId: string;
  matchId: string;
  questions: PublicVerificationSessionDTO['questions'];
  status: string;
  createdAt: string;
} | null> {
  const repo = getRepository();
  const match = await repo.getMatchById(matchId);
  if (!match) {
    throw new NotFoundError(`Match "${matchId}" not found.`);
  }
  if (match.status !== 'VERIFYING') {
    return null;
  }
  const openSession = await repo.getOpenVerificationSessionByMatchId(matchId);
  if (!openSession) {
    return null;
  }
  return {
    sessionId: openSession.id,
    matchId: openSession.matchId,
    questions: openSession.questions,
    status: match.status,
    createdAt: openSession.createdAt,
  };
}

export async function startOwnershipVerification(
  req: StartVerificationRequest,
): Promise<{
  session: PublicVerificationSessionDTO;
  match: PublicMatchDTO;
}> {
  const repo = getRepository();
  const initialMatch = await repo.getMatchById(req.matchId);
  if (!initialMatch) {
    throw new NotFoundError(`Match "${req.matchId}" not found.`);
  }

  assertValidStatusTransition(initialMatch.status, 'VERIFYING', 'Match');

  const [lostItem, foundItem] = await Promise.all([
    repo.getItemById(initialMatch.lostItemId),
    repo.getItemById(initialMatch.foundItemId),
  ]);
  if (!lostItem || !foundItem) {
    throw new NotFoundError('Associated lost or found item record is missing.');
  }

  const { questions, aiEngine, traceStep } = await generateVerificationQuestions({
    foundItem,
    lostItem,
  });

  const now = new Date().toISOString();
  const session: VerificationSessionRecord = {
    id: `ver-${globalThis.crypto.randomUUID().slice(0, 8)}`,
    matchId: initialMatch.id,
    foundItemId: foundItem.id,
    lostItemId: lostItem.id,
    claimantLabel: req.claimantLabel,
    questions,
    aiEngine,
    createdAt: now,
    updatedAt: now,
  };

  const updatedMatch = await repo.runMatchTransaction(
    req.matchId,
    async (current) => {
      if (!current) {
        throw new NotFoundError(`Match "${req.matchId}" not found.`);
      }
      assertValidStatusTransition(current.status, 'VERIFYING', 'Match');
      const nextMatch = {
        ...current,
        status: 'VERIFYING' as const,
        updatedAt: now,
        agentTrace: [...current.agentTrace, traceStep],
      };
      return { matchToSave: nextMatch, result: nextMatch };
    },
  );

  await repo.saveVerificationSession(session);

  return {
    session: toPublicVerificationSessionDTO(session),
    match: toPublicMatchDTO(updatedMatch, lostItem, foundItem),
  };
}

export async function submitOwnershipVerification(
  req: SubmitVerificationRequest,
): Promise<{
  session: PublicVerificationSessionDTO;
  match: PublicMatchDTO;
  issuedPass?: IssuedRecoveryPass;
}> {
  const repo = getRepository();
  const session = await repo.getVerificationSessionById(req.sessionId);
  if (!session) {
    throw new NotFoundError(`Verification session "${req.sessionId}" not found.`);
  }

  if (session.evaluation) {
    throw new ConflictError('This verification session has already been evaluated.');
  }

  // Validate submitted questionIds match session.questions cleanly
  const expectedIds = new Set(session.questions.map((q) => q.id));
  const seenAnswerIds = new Set<string>();
  for (const ans of req.answers) {
    if (!expectedIds.has(ans.questionId)) {
      throw new BadRequestError(
        `Unknown verification question ID "${ans.questionId}".`,
      );
    }
    if (seenAnswerIds.has(ans.questionId)) {
      throw new BadRequestError(
        `Duplicate answer for verification question "${ans.questionId}".`,
      );
    }
    seenAnswerIds.add(ans.questionId);
  }
  for (const q of session.questions) {
    if (!seenAnswerIds.has(q.id)) {
      throw new BadRequestError(
        `Missing answer for verification question "${q.id}".`,
      );
    }
  }

  const initialMatch = await repo.getMatchById(session.matchId);
  if (!initialMatch) {
    throw new NotFoundError('Associated match record not found.');
  }

  const [lostItem, foundItem] = await Promise.all([
    repo.getItemById(initialMatch.lostItemId),
    repo.getItemById(initialMatch.foundItemId),
  ]);
  if (!lostItem || !foundItem) {
    throw new NotFoundError('Associated item records not found.');
  }

  const { evaluation, aiEngine, traceStep } =
    await evaluateVerificationSubmission({
      foundItem,
      questions: session.questions,
      answers: req.answers,
    });

  const now = new Date().toISOString();
  const targetStatus =
    evaluation.verdict === 'VERIFIED' ? 'VERIFIED' : 'MATCHED';

  const { updatedMatch, issuedPass } = await repo.runMatchTransaction(
    session.matchId,
    async (current) => {
      if (!current) {
        throw new NotFoundError('Associated match record not found.');
      }
      assertValidStatusTransition(current.status, targetStatus, 'Match');

      let passResult: ReturnType<typeof issueRecoveryHandoffPass> | undefined;
      const nextTrace = [...current.agentTrace, traceStep];
      if (evaluation.verdict === 'VERIFIED') {
        passResult = issueRecoveryHandoffPass(current.id);
        nextTrace.push(passResult.traceStep);
      }

      const nextMatch = {
        ...current,
        status: targetStatus as 'VERIFIED' | 'MATCHED',
        verificationSummary: {
          verdict: evaluation.verdict,
          confidenceScore: evaluation.confidenceScore,
          rationale: evaluation.rationale,
          matchedSignals: evaluation.matchedSignals,
          evaluatedAt: now,
        },
        ...(passResult ? { recoveryHandoff: passResult.persistedHandoff } : {}),
        agentTrace: nextTrace,
        updatedAt: now,
      };

      return {
        matchToSave: nextMatch,
        result: {
          updatedMatch: nextMatch,
          issuedPass: passResult?.issuedPass,
        },
      };
    },
  );

  session.submittedAnswers = req.answers;
  session.evaluation = evaluation;
  session.aiEngine = aiEngine;
  session.updatedAt = now;

  let notification: NotificationRecord;
  const writes: Promise<unknown>[] = [repo.saveVerificationSession(session)];

  if (evaluation.verdict === 'VERIFIED') {
    lostItem.status = 'VERIFIED';
    lostItem.updatedAt = now;
    foundItem.status = 'VERIFIED';
    foundItem.updatedAt = now;
    writes.push(repo.saveItem(lostItem), repo.saveItem(foundItem));

    notification = buildNotification({
      type: 'VERIFICATION_PASSED',
      recipientRole: 'BOTH',
      title: `Ownership Verified (${evaluation.confidenceScore}%)`,
      message: `One-time recovery pass issued for "${foundItem.title}". Schedule pickup at a campus desk.`,
      matchId: updatedMatch.id,
      itemId: foundItem.id,
    });
  } else {
    notification = buildNotification({
      type: 'VERIFICATION_REVIEW',
      recipientRole: 'OWNER',
      title:
        evaluation.verdict === 'NEEDS_REVIEW'
          ? 'Verification Needs Desk Review'
          : 'Verification Declined',
      message: `${evaluation.rationale} (${evaluation.confidenceScore}% confidence).`,
      matchId: updatedMatch.id,
      itemId: foundItem.id,
    });
  }

  writes.push(repo.saveNotification(notification));
  await Promise.all(writes);

  return {
    session: toPublicVerificationSessionDTO(session),
    match: toPublicMatchDTO(updatedMatch, lostItem, foundItem),
    ...(issuedPass ? { issuedPass } : {}),
  };
}

export async function scheduleItemRecovery(
  req: ScheduleRecoveryRequest,
): Promise<PublicMatchDTO> {
  const repo = getRepository();
  const now = new Date().toISOString();

  const updatedMatch = await repo.runMatchTransaction(
    req.matchId,
    async (current) => {
      if (!current) {
        throw new NotFoundError(`Match "${req.matchId}" not found.`);
      }
      assertValidStatusTransition(current.status, 'HANDOFF_SCHEDULED', 'Match');
      if (!current.recoveryHandoff) {
        throw new ConflictError(
          'Recovery handoff pass is not available until ownership is VERIFIED.',
        );
      }

      const nextMatch = {
        ...current,
        status: 'HANDOFF_SCHEDULED' as const,
        recoveryHandoff: {
          ...current.recoveryHandoff,
          pickupDesk: req.pickupDesk,
          pickupTime: req.pickupTime,
          scheduledAt: now,
        },
        agentTrace: [
          ...current.agentTrace,
          createScheduleTraceStep(req.pickupDesk, req.pickupTime),
        ],
        updatedAt: now,
      };
      return { matchToSave: nextMatch, result: nextMatch };
    },
  );

  const [lostItem, foundItem] = await Promise.all([
    repo.getItemById(updatedMatch.lostItemId),
    repo.getItemById(updatedMatch.foundItemId),
  ]);
  if (!lostItem || !foundItem) {
    throw new NotFoundError('Associated item records not found.');
  }

  lostItem.status = 'HANDOFF_SCHEDULED';
  lostItem.updatedAt = now;
  foundItem.status = 'HANDOFF_SCHEDULED';
  foundItem.updatedAt = now;

  const notification = buildNotification({
    type: 'HANDOFF_SCHEDULED',
    recipientRole: 'BOTH',
    title: 'Campus Pickup Scheduled',
    message: `"${foundItem.title}" pickup scheduled at ${req.pickupDesk} (${req.pickupTime}). Present your one-time recovery pass at the desk.`,
    matchId: updatedMatch.id,
    itemId: foundItem.id,
  });

  await Promise.all([
    repo.saveItem(lostItem),
    repo.saveItem(foundItem),
    repo.saveNotification(notification),
  ]);

  return toPublicMatchDTO(updatedMatch, lostItem, foundItem);
}

export async function completeItemRecovery(
  req: CompleteRecoveryRequest,
): Promise<PublicMatchDTO> {
  const repo = getRepository();
  const now = new Date().toISOString();

  const updatedMatch = await repo.runMatchTransaction(
    req.matchId,
    async (current) => {
      if (!current) {
        throw new NotFoundError(`Match "${req.matchId}" not found.`);
      }
      assertValidStatusTransition(current.status, 'RECOVERED', 'Match');
      if (!current.recoveryHandoff) {
        throw new ConflictError('No recovery handoff pass exists for this match.');
      }
      if (
        !verifyHandoffCodeHash(
          req.handoffCode,
          current.recoveryHandoff.handoffCodeHash,
        )
      ) {
        throw new BadRequestError(
          'Handoff code does not match the issued Recovery Pass.',
        );
      }

      const nextMatch = {
        ...current,
        status: 'RECOVERED' as const,
        recoveryHandoff: {
          ...current.recoveryHandoff,
          recoveredAt: now,
          verifiedByStaff: req.verifiedByStaff,
        },
        agentTrace: [
          ...current.agentTrace,
          createCompletionTraceStep(req.verifiedByStaff),
        ],
        updatedAt: now,
      };
      return { matchToSave: nextMatch, result: nextMatch };
    },
  );

  const [lostItem, foundItem] = await Promise.all([
    repo.getItemById(updatedMatch.lostItemId),
    repo.getItemById(updatedMatch.foundItemId),
  ]);
  if (!lostItem || !foundItem) {
    throw new NotFoundError('Associated item records not found.');
  }

  lostItem.status = 'RECOVERED';
  lostItem.updatedAt = now;
  foundItem.status = 'RECOVERED';
  foundItem.updatedAt = now;

  const notification = buildNotification({
    type: 'ITEM_RECOVERED',
    recipientRole: 'BOTH',
    title: 'Recovery Complete',
    message: `"${foundItem.title}" has been verified and returned to its owner via ${req.verifiedByStaff}.`,
    matchId: updatedMatch.id,
    itemId: foundItem.id,
  });

  await Promise.all([
    repo.saveItem(lostItem),
    repo.saveItem(foundItem),
    repo.saveNotification(notification),
  ]);

  return toPublicMatchDTO(updatedMatch, lostItem, foundItem);
}

export async function listNotifications(): Promise<NotificationRecord[]> {
  return getRepository().listNotifications();
}

export async function markNotificationsRead(ids?: string[]): Promise<number> {
  return getRepository().markNotificationsRead(ids);
}
