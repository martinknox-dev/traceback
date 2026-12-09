import { z } from 'zod';

export const VerificationVerdictSchema = z.enum([
  'VERIFIED',
  'NEEDS_REVIEW',
  'REJECTED',
]);

export const VerificationQuestionSchema = z.object({
  id: z.string().min(1),
  prompt: z.string().min(5).max(300),
  placeholder: z.string().max(120).optional(),
});

export const VerificationQuestionsLLMOutputSchema = z.object({
  questions: z.array(VerificationQuestionSchema).min(2).max(3),
});

export const VerificationEvaluationLLMOutputSchema = z.object({
  confidenceScore: z.number().min(0).max(100),
  verdict: VerificationVerdictSchema,
  rationale: z.string().min(10).max(500),
  matchedSignals: z.array(z.string().max(120)).max(6),
});

export const GetActiveVerificationQuerySchema = z.object({
  matchId: z.string().trim().min(1, 'Match ID is required'),
});

export const StartVerificationRequestSchema = z.object({
  matchId: z.string().trim().min(1, 'Match ID is required'),
  claimantLabel: z.string().trim().max(80).optional().default('Campus Claimant'),
});

export const SubmitVerificationAnswerSchema = z.object({
  questionId: z.string().min(1),
  answer: z.string().trim().min(1, 'Please answer all verification questions').max(500),
});

export const SubmitVerificationRequestSchema = z.object({
  sessionId: z.string().trim().min(1, 'Session ID is required'),
  answers: z.array(SubmitVerificationAnswerSchema).min(1).max(5),
});

export const VerificationSessionRecordSchema = z.object({
  id: z.string().min(1),
  matchId: z.string().min(1),
  foundItemId: z.string().min(1),
  lostItemId: z.string().min(1),
  claimantLabel: z.string(),
  questions: z.array(VerificationQuestionSchema),
  submittedAnswers: z.array(SubmitVerificationAnswerSchema).optional(),
  evaluation: VerificationEvaluationLLMOutputSchema.optional(),
  aiEngine: z.enum(['gemini', 'fallback']),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const PublicVerificationSessionDTOSchema = VerificationSessionRecordSchema.omit({
  submittedAnswers: true,
});

export type VerificationVerdict = z.infer<typeof VerificationVerdictSchema>;
export type VerificationQuestion = z.infer<typeof VerificationQuestionSchema>;
export type VerificationQuestionsLLMOutput = z.infer<
  typeof VerificationQuestionsLLMOutputSchema
>;
export type VerificationEvaluation = z.infer<
  typeof VerificationEvaluationLLMOutputSchema
>;
export type StartVerificationRequest = z.infer<
  typeof StartVerificationRequestSchema
>;
export type SubmitVerificationAnswer = z.infer<
  typeof SubmitVerificationAnswerSchema
>;
export type SubmitVerificationRequest = z.infer<
  typeof SubmitVerificationRequestSchema
>;
export type VerificationSessionRecord = z.infer<
  typeof VerificationSessionRecordSchema
>;
export type PublicVerificationSessionDTO = z.infer<
  typeof PublicVerificationSessionDTOSchema
>;
