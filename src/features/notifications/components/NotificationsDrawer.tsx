'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Bell, CheckCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { NotificationRecord } from '@/features/notifications/schemas';
import { formatRelativeTime } from '@/lib/dateUtils';
import { formatRecipientRoleLabel } from '@/lib/utils';

interface NotificationsDrawerProps {
  notifications: NotificationRecord[];
  onMarkAllRead: () => void;
  onSelectMatch: (matchId: string) => void;
}

export function NotificationsDrawer({
  notifications,
  onMarkAllRead,
  onSelectMatch,
}: NotificationsDrawerProps) {
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="secondary"
          size="icon"
          aria-label={`Notifications (${unreadCount} unread)`}
          className="relative"
        >
          <Bell className="h-4 w-4 text-[#F4F4F5]" aria-hidden="true" />
          {unreadCount > 0 ? (
            <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F59E0B] px-1 font-mono text-[10px] font-medium tabular-nums text-[#09090B]">
              {unreadCount}
            </span>
          ) : null}
        </Button>
      </DialogTrigger>

      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-white/[0.08] bg-[#111113] text-[#F4F4F5] shadow-2xl focus:outline-none">
          <div className="flex items-start justify-between border-b border-white/[0.08] px-5 py-4">
            <div>
              <DialogTitle className="text-base font-semibold tracking-[-0.015em] text-[#F4F4F5]">
                Notifications
              </DialogTitle>
              <DialogDescription className="mt-1 text-xs text-[#8A8A93]">
                Match and recovery desk activity.
              </DialogDescription>
            </div>
            <DialogPrimitive.Close
              aria-label="Close notifications"
              className="rounded-md p-1.5 text-[#A1A1AA] hover:bg-[#18181B] hover:text-[#F4F4F5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4F4F5]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>

          <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-2.5">
            <span className="font-mono text-[11px] text-[#8A8A93]" aria-live="polite">
              {unreadCount} unread
            </span>
            {unreadCount > 0 ? (
              <Button variant="ghost" size="sm" onClick={onMarkAllRead}>
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Mark all read
              </Button>
            ) : null}
          </div>

          <div
            className="flex-1 divide-y divide-white/[0.06] overflow-y-auto"
            aria-live="polite"
          >
            {notifications.length === 0 ? (
              <p className="px-5 py-12 text-center text-sm text-[#8A8A93]">
                No notifications yet.
              </p>
            ) : (
              notifications.map((notif) => {
                const isPositive =
                  notif.type === 'VERIFICATION_PASSED' ||
                  notif.type === 'ITEM_RECOVERED';
                return (
                  <div
                    key={notif.id}
                    className={`px-5 py-4 transition-colors ${
                      notif.read ? 'bg-[#111113]' : 'bg-[#151518]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                      <div className="flex items-center gap-2 text-[#A1A1AA]">
                        {!notif.read ? (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isPositive ? 'bg-[#34D399]' : 'bg-[#F59E0B]'
                            }`}
                            aria-hidden="true"
                          />
                        ) : null}
                        <span>{formatRecipientRoleLabel(notif.recipientRole)}</span>
                      </div>
                      <span className="text-[#8A8A93]">
                        {formatRelativeTime(notif.createdAt)}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-medium text-[#F4F4F5]">
                      {notif.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
                      {notif.message}
                    </p>
                    {notif.matchId ? (
                      <DialogPrimitive.Close asChild>
                        <button
                          type="button"
                          onClick={() => onSelectMatch(notif.matchId!)}
                          className="mt-2.5 text-xs font-medium text-[#F4F4F5] hover:underline"
                        >
                          Open in Recovery Desk →
                        </button>
                      </DialogPrimitive.Close>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
