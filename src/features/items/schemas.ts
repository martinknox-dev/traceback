import { z } from 'zod';
import { CAMPUS_ZONES } from '@/lib/campusZones';

const VALID_ZONE_IDS = new Set(CAMPUS_ZONES.map((z) => z.id));

export const ItemTypeSchema = z.enum(['LOST', 'FOUND']);

export const ItemCategorySchema = z.enum([
  'ELECTRONICS',
  'ID_CARDS',
  'ACCESSORIES',
  'BAGS',
  'BOTTLES',
  'STATIONERY',
  'KEYS',
  'OTHER',
]);

export const ItemStatusSchema = z.enum([
  'OPEN',
  'MATCHED',
  'VERIFYING',
  'VERIFIED',
  'HANDOFF_SCHEDULED',
  'RECOVERED',
]);

export const AgentNameSchema = z.enum([
  'IntakeVisionAgent',
  'MatchingDetectiveAgent',
  'VerificationAgent',
  'RecoveryCoordinatorAgent',
]);

export const AgentTraceStatusSchema = z.enum([
  'COMPLETED',
  'FALLBACK',
  'SKIPPED',
  'FAILED',
]);

export const AgentTraceStepSchema = z.object({
  agentName: AgentNameSchema,
  action: z.string().min(1).max(120),
  status: AgentTraceStatusSchema,
  durationMs: z.number().nonnegative(),
  summary: z.string().min(1).max(500),
  timestamp: z.string().datetime(),
});

export const VisionAnalysisSchema = z.object({
  category: ItemCategorySchema,
  title: z.string().min(2).max(120),
  primaryColors: z.array(z.string().min(1).max(32)).min(1).max(5),
  brandOrModel: z.string().max(80).default('Unknown'),
  publicSummary: z.string().min(5).max(400),
  semanticTags: z.array(z.string().min(1).max(40)).min(1).max(12),
  hiddenAttributes: z.array(z.string().min(1).max(160)).max(8),
});

export const AnalyzeImageRequestSchema = z.object({
  type: ItemTypeSchema.default('FOUND'),
  description: z.string().max(1500).optional().default(''),
  imageDataUrl: z.string().max(6_000_000).optional(),
});

export const CreateItemRequestSchema = z.object({
  type: ItemTypeSchema,
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(120),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(1500),
  category: ItemCategorySchema,
  zoneId: z
    .string()
    .trim()
    .min(2, 'Please select a campus zone')
    .max(64)
    .refine((val) => VALID_ZONE_IDS.has(val), {
      message: 'Please select a valid campus zone',
    }),
  occurredAt: z.string().refine((val) => !Number.isNaN(new Date(val).getTime()), {
    message: 'Please provide a valid date and time',
  }),
  primaryColors: z.array(z.string().trim().min(1).max(32)).max(5).default([]),
  brandOrModel: z.string().trim().max(80).optional().default('Unknown'),
  semanticTags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  hiddenAttributes: z.array(z.string().trim().min(1).max(160)).max(8).default([]),
  contactHint: z.string().trim().max(120).optional().default('Campus Portal User'),
  imageDataUrl: z.string().max(6_000_000).optional(),
});

export const ItemRecordSchema = z.object({
  id: z.string().min(1),
  type: ItemTypeSchema,
  status: ItemStatusSchema,
  title: z.string().min(1),
  description: z.string().min(1),
  publicSummary: z.string().min(1),
  category: ItemCategorySchema,
  zoneId: z.string().min(1),
  occurredAt: z.string().datetime(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  primaryColors: z.array(z.string()),
  brandOrModel: z.string(),
  semanticTags: z.array(z.string()),
  hiddenAttributes: z.array(z.string()),
  contactHint: z.string(),
  imageDataUrl: z.string(),
  aiEngine: z.enum(['gemini', 'fallback']),
  agentTrace: z.array(AgentTraceStepSchema),
});

export const ListItemsQuerySchema = z.object({
  type: ItemTypeSchema.optional(),
  zoneId: z
    .string()
    .trim()
    .refine((val) => val === 'ALL' || VALID_ZONE_IDS.has(val), {
      message: 'Invalid campus zone filter',
    })
    .optional(),
});

export const PublicItemDTOSchema = ItemRecordSchema.omit({
  hiddenAttributes: true,
  contactHint: true,
}).extend({
  hasHiddenClues: z.boolean(),
});

export type ItemType = z.infer<typeof ItemTypeSchema>;
export type ItemCategory = z.infer<typeof ItemCategorySchema>;
export type ItemStatus = z.infer<typeof ItemStatusSchema>;
export type AgentName = z.infer<typeof AgentNameSchema>;
export type AgentTraceStatus = z.infer<typeof AgentTraceStatusSchema>;
export type AgentTraceStep = z.infer<typeof AgentTraceStepSchema>;
export type VisionAnalysisResult = z.infer<typeof VisionAnalysisSchema>;
export type AnalyzeImageRequest = z.infer<typeof AnalyzeImageRequestSchema>;
export type CreateItemRequest = z.infer<typeof CreateItemRequestSchema>;
export type ItemRecord = z.infer<typeof ItemRecordSchema>;
export type PublicItemDTO = z.infer<typeof PublicItemDTOSchema>;
