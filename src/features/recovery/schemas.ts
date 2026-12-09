import { z } from 'zod';
import { CAMPUS_ZONES, PICKUP_DESKS } from '@/lib/campusZones';

const VALID_PICKUP_DESKS = new Set(PICKUP_DESKS);
const VALID_ZONE_IDS = new Set(CAMPUS_ZONES.map((z) => z.id));

export const ListMatchesQuerySchema = z.object({
  zoneId: z
    .string()
    .trim()
    .refine((val) => val === 'ALL' || VALID_ZONE_IDS.has(val), {
      message: 'Invalid campus zone filter',
    })
    .optional(),
});

export const ScheduleRecoveryRequestSchema = z.object({
  matchId: z.string().trim().min(1, 'Match ID is required'),
  pickupDesk: z
    .string()
    .trim()
    .min(3, 'Please select a campus pickup desk')
    .max(120)
    .refine((val) => VALID_PICKUP_DESKS.has(val), {
      message: 'Please select an authorized campus pickup desk',
    }),
  pickupTime: z.string().trim().min(3, 'Please choose a pickup window').max(120),
});

export const CompleteRecoveryRequestSchema = z.object({
  matchId: z.string().trim().min(1, 'Match ID is required'),
  handoffCode: z.string().trim().min(4, 'Handoff code is required').max(32),
  verifiedByStaff: z.string().trim().min(2).max(80).optional().default('Campus Security Steward'),
});

export type ScheduleRecoveryRequest = z.infer<typeof ScheduleRecoveryRequestSchema>;
export type CompleteRecoveryRequest = z.infer<typeof CompleteRecoveryRequestSchema>;
