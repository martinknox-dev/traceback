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

export class NotFoundError extends Error {
  public readonly statusCode = 404;
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class BadRequestError extends Error {
  public readonly statusCode = 400;
  constructor(message: string) {
    super(message);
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
    await repo.saveItem(newItem);

    for (const match of matchingResult.matches) {
      await repo.saveMatch(match);
      const counterpartId =
        newItem.type === 'LOST' ? match.foundItemId : match.lostItemId;
      const counterpart = itemById.get(counterpartId);
      if (counterpart && counterpart.status === 'OPEN') {
        counterpart.status = 'MATCHED';
        counterpart.updatedAt = new Date().toISOString();
        await repo.saveItem(counterpart);
      }
    }

    const notifs = coordinateMatchNotifications(
      matchingResult.matches,
      (id) => itemById.get(id),
    );
    for (const notif of notifs) {
      await repo.saveNotification(notif);
    }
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

export async function startOwnershipVerification(
  req: StartVerificationRequest,
): Promise<{
  session: PublicVerificationSessionDTO;
  match: PublicMatchDTO;
}> {
  const repo = getRepository();
  const match = await repo.getMatchById(req.matchId);
  if (!match) {
    throw new NotFoundError(`Match "${req.matchId}" not found.`);
  }

  assertValidStatusTransition(match.status, 'VERIFYING', 'Match');

  const [lostItem, foundItem] = await Promise.all([
    repo.getItemById(match.lostItemId),
    repo.getItemById(match.foundItemId),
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
    matchId: match.id,
    foundItemId: foundItem.id,
    lostItemId: lostItem.id,
    claimantLabel: req.claimantLabel,
    questions,
    aiEngine,
    createdAt: now,
    updatedAt: now,
  };

  match.status = 'VERIFYING';
  match.updatedAt = now;
  match.agentTrace = [...match.agentTrace, traceStep];

  await Promise.all([
    repo.saveVerificationSession(session),
    repo.saveMatch(match),
  ]);

  return {
    session: toPublicVerificationSessionDTO(session),
    match: toPublicMatchDTO(match, lostItem, foundItem),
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

  const match = await repo.getMatchById(session.matchId);
  if (!match) {
    throw new NotFoundError('Associated match record not found.');
  }

  const [lostItem, foundItem] = await Promise.all([
    repo.getItemById(match.lostItemId),
    repo.getItemById(match.foundItemId),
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
  session.submittedAnswers = req.answers;
  session.evaluation = evaluation;
  session.aiEngine = aiEngine;
  session.updatedAt = now;

  const targetStatus =
    evaluation.verdict === 'VERIFIED' ? 'VERIFIED' : 'MATCHED';
  assertValidStatusTransition(match.status, targetStatus, 'Match');

  match.status = targetStatus;
  match.verificationSummary = {
    verdict: evaluation.verdict,
    confidenceScore: evaluation.confidenceScore,
    rationale: evaluation.rationale,
    matchedSignals: evaluation.matchedSignals,
    evaluatedAt: now,
  };
  match.agentTrace = [...match.agentTrace, traceStep];
  match.updatedAt = now;

  let notification: NotificationRecord;
  let issuedPass: IssuedRecoveryPass | undefined;
  if (evaluation.verdict === 'VERIFIED') {
    const pass = issueRecoveryHandoffPass(match.id);
    match.recoveryHandoff = pass.persistedHandoff;
    match.agentTrace = [...match.agentTrace, pass.traceStep];
    issuedPass = pass.issuedPass;

    lostItem.status = 'VERIFIED';
    lostItem.updatedAt = now;
    foundItem.status = 'VERIFIED';
    foundItem.updatedAt = now;
    await Promise.all([repo.saveItem(lostItem), repo.saveItem(foundItem)]);

    notification = buildNotification({
      type: 'VERIFICATION_PASSED',
      recipientRole: 'BOTH',
      title: `Ownership Verified (${evaluation.confidenceScore}%)`,
      message: `One-time recovery pass issued for "${foundItem.title}". Schedule pickup at a campus desk.`,
      matchId: match.id,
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
      matchId: match.id,
      itemId: foundItem.id,
    });
  }

  await Promise.all([
    repo.saveVerificationSession(session),
    repo.saveMatch(match),
    repo.saveNotification(notification),
  ]);

  return {
    session: toPublicVerificationSessionDTO(session),
    match: toPublicMatchDTO(match, lostItem, foundItem),
    ...(issuedPass ? { issuedPass } : {}),
  };
}

export async function scheduleItemRecovery(
  req: ScheduleRecoveryRequest,
): Promise<PublicMatchDTO> {
  const repo = getRepository();
  const match = await repo.getMatchById(req.matchId);
  if (!match) {
    throw new NotFoundError(`Match "${req.matchId}" not found.`);
  }

  assertValidStatusTransition(match.status, 'HANDOFF_SCHEDULED', 'Match');

  if (!match.recoveryHandoff) {
    throw new ConflictError(
      'Recovery handoff pass is not available until ownership is VERIFIED.',
    );
  }

  const [lostItem, foundItem] = await Promise.all([
    repo.getItemById(match.lostItemId),
    repo.getItemById(match.foundItemId),
  ]);
  if (!lostItem || !foundItem) {
    throw new NotFoundError('Associated item records not found.');
  }

  const now = new Date().toISOString();
  match.status = 'HANDOFF_SCHEDULED';
  match.recoveryHandoff = {
    ...match.recoveryHandoff,
    pickupDesk: req.pickupDesk,
    pickupTime: req.pickupTime,
    scheduledAt: now,
  };
  match.agentTrace = [
    ...match.agentTrace,
    createScheduleTraceStep(req.pickupDesk, req.pickupTime),
  ];
  match.updatedAt = now;

  lostItem.status = 'HANDOFF_SCHEDULED';
  lostItem.updatedAt = now;
  foundItem.status = 'HANDOFF_SCHEDULED';
  foundItem.updatedAt = now;

  const notification = buildNotification({
    type: 'HANDOFF_SCHEDULED',
    recipientRole: 'BOTH',
    title: 'Campus Pickup Scheduled',
    message: `"${foundItem.title}" pickup scheduled at ${req.pickupDesk} (${req.pickupTime}). Present your one-time recovery pass at the desk.`,
    matchId: match.id,
    itemId: foundItem.id,
  });

  await Promise.all([
    repo.saveMatch(match),
    repo.saveItem(lostItem),
    repo.saveItem(foundItem),
    repo.saveNotification(notification),
  ]);

  return toPublicMatchDTO(match, lostItem, foundItem);
}

export async function completeItemRecovery(
  req: CompleteRecoveryRequest,
): Promise<PublicMatchDTO> {
  const repo = getRepository();
  const match = await repo.getMatchById(req.matchId);
  if (!match) {
    throw new NotFoundError(`Match "${req.matchId}" not found.`);
  }

  assertValidStatusTransition(match.status, 'RECOVERED', 'Match');

  if (!match.recoveryHandoff) {
    throw new ConflictError('No recovery handoff pass exists for this match.');
  }

  if (!verifyHandoffCodeHash(req.handoffCode, match.recoveryHandoff.handoffCodeHash)) {
    throw new BadRequestError(
      'Handoff code does not match the issued Recovery Pass.',
    );
  }

  const [lostItem, foundItem] = await Promise.all([
    repo.getItemById(match.lostItemId),
    repo.getItemById(match.foundItemId),
  ]);
  if (!lostItem || !foundItem) {
    throw new NotFoundError('Associated item records not found.');
  }

  const now = new Date().toISOString();
  match.status = 'RECOVERED';
  match.recoveryHandoff = {
    ...match.recoveryHandoff,
    recoveredAt: now,
    verifiedByStaff: req.verifiedByStaff,
  };
  match.agentTrace = [
    ...match.agentTrace,
    createCompletionTraceStep(req.verifiedByStaff),
  ];
  match.updatedAt = now;

  lostItem.status = 'RECOVERED';
  lostItem.updatedAt = now;
  foundItem.status = 'RECOVERED';
  foundItem.updatedAt = now;

  const notification = buildNotification({
    type: 'ITEM_RECOVERED',
    recipientRole: 'BOTH',
    title: 'Recovery Complete',
    message: `"${foundItem.title}" has been verified and returned to its owner via ${req.verifiedByStaff}.`,
    matchId: match.id,
    itemId: foundItem.id,
  });

  await Promise.all([
    repo.saveMatch(match),
    repo.saveItem(lostItem),
    repo.saveItem(foundItem),
    repo.saveNotification(notification),
  ]);

  return toPublicMatchDTO(match, lostItem, foundItem);
}

export async function listNotifications(): Promise<NotificationRecord[]> {
  return getRepository().listNotifications();
}

export async function markNotificationsRead(ids?: string[]): Promise<number> {
  return getRepository().markNotificationsRead(ids);
}
