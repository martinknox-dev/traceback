import { z } from 'zod';

export const NotificationTypeSchema = z.enum([
  'MATCH_DETECTED',
  'VERIFICATION_PASSED',
  'VERIFICATION_REVIEW',
  'HANDOFF_SCHEDULED',
  'ITEM_RECOVERED',
]);

export const NotificationRecipientRoleSchema = z.enum(['OWNER', 'FINDER', 'BOTH']);

export const NotificationRecordSchema = z.object({
  id: z.string().min(1),
  type: NotificationTypeSchema,
  recipientRole: NotificationRecipientRoleSchema,
  title: z.string().min(1).max(120),
  message: z.string().min(1).max(320),
  matchId: z.string().optional(),
  itemId: z.string().optional(),
  read: z.boolean(),
  createdAt: z.string().datetime(),
});

export const MarkNotificationsReadSchema = z.object({
  ids: z.array(z.string().min(1)).optional(),
  all: z.boolean().optional(),
});

export type NotificationType = z.infer<typeof NotificationTypeSchema>;
export type NotificationRecipientRole = z.infer<
  typeof NotificationRecipientRoleSchema
>;
export type NotificationRecord = z.infer<typeof NotificationRecordSchema>;
export type MarkNotificationsReadRequest = z.infer<
  typeof MarkNotificationsReadSchema
>;
