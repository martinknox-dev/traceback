import { z } from 'zod';

export const ScheduleRecoveryRequestSchema = z.object({
  matchId: z.string().trim().min(1, 'Match ID is required'),
  pickupDesk: z.string().trim().min(3, 'Please select a campus pickup desk').max(120),
  pickupTime: z.string().trim().min(3, 'Please choose a pickup window').max(120),
});

export const CompleteRecoveryRequestSchema = z.object({
  matchId: z.string().trim().min(1, 'Match ID is required'),
  handoffCode: z.string().trim().min(4, 'Handoff code is required').max(32),
  verifiedByStaff: z.string().trim().min(2).max(80).optional().default('Campus Security Steward'),
});

export type ScheduleRecoveryRequest = z.infer<typeof ScheduleRecoveryRequestSchema>;
export type CompleteRecoveryRequest = z.infer<typeof CompleteRecoveryRequestSchema>;
