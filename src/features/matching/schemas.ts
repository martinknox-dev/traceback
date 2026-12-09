import { z } from 'zod';
import {
  AgentTraceStepSchema,
  ItemStatusSchema,
  PublicItemDTOSchema,
} from '@/features/items/schemas';

export const ScoreBreakdownSchema = z.object({
  visualSemantic: z.number().min(0).max(100),
  locationProximity: z.number().min(0).max(100),
  temporalPlausibility: z.number().min(0).max(100),
  distanceMeters: z.number().nonnegative(),
  hoursDelta: z.number(),
});

export const MatchRationaleLLMOutputSchema = z.object({
  aiRationale: z.string().min(10).max(450),
});

export const MatchVerificationSummarySchema = z.object({
  verdict: z.enum(['VERIFIED', 'NEEDS_REVIEW', 'REJECTED']),
  confidenceScore: z.number().min(0).max(100),
  rationale: z.string(),
  matchedSignals: z.array(z.string()),
  evaluatedAt: z.string().datetime(),
});

export const RecoveryHandoffSchema = z.object({
  handoffCodeHash: z.string().length(64),
  pickupDesk: z.string().optional(),
  pickupTime: z.string().optional(),
  scheduledAt: z.string().datetime().optional(),
  recoveredAt: z.string().datetime().optional(),
  verifiedByStaff: z.string().optional(),
});

export const PublicRecoveryHandoffSchema = z.object({
  hasHandoffPass: z.boolean(),
  pickupDesk: z.string().optional(),
  pickupTime: z.string().optional(),
  scheduledAt: z.string().datetime().optional(),
  recoveredAt: z.string().datetime().optional(),
  verifiedByStaff: z.string().optional(),
});

export const IssuedRecoveryPassSchema = z.object({
  handoffCode: z.string().min(4),
  qrPayload: z.string().min(4),
  qrSvg: z.string().min(10),
});

export const MatchRecordSchema = z.object({
  id: z.string().min(1),
  lostItemId: z.string().min(1),
  foundItemId: z.string().min(1),
  status: ItemStatusSchema,
  overallScore: z.number().min(0).max(100),
  breakdown: ScoreBreakdownSchema,
  aiRationale: z.string().min(1),
  aiEngine: z.enum(['gemini', 'fallback']),
  agentTrace: z.array(AgentTraceStepSchema),
  verificationSummary: MatchVerificationSummarySchema.optional(),
  recoveryHandoff: RecoveryHandoffSchema.optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const PublicMatchDTOSchema = MatchRecordSchema.omit({
  recoveryHandoff: true,
}).extend({
  recoveryHandoff: PublicRecoveryHandoffSchema.optional(),
  lostItem: PublicItemDTOSchema,
  foundItem: PublicItemDTOSchema,
});

export type ScoreBreakdown = z.infer<typeof ScoreBreakdownSchema>;
export type MatchRationaleLLMOutput = z.infer<typeof MatchRationaleLLMOutputSchema>;
export type MatchVerificationSummary = z.infer<typeof MatchVerificationSummarySchema>;
export type RecoveryHandoff = z.infer<typeof RecoveryHandoffSchema>;
export type PublicRecoveryHandoff = z.infer<typeof PublicRecoveryHandoffSchema>;
export type IssuedRecoveryPass = z.infer<typeof IssuedRecoveryPassSchema>;
export type MatchRecord = z.infer<typeof MatchRecordSchema>;
export type PublicMatchDTO = z.infer<typeof PublicMatchDTOSchema>;
