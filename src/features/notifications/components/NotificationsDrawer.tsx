'use client';

import { Bell, CheckCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { NotificationRecord } from '@/features/notifications/schemas';
import { formatRelativeTime } from '@/lib/dateUtils';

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
          variant="outline"
          size="sm"
          aria-label={`Notifications (${unreadCount} unread)`}
          className="relative"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Alerts</span>
          {unreadCount > 0 ? (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-500 px-1.5 text-[11px] font-semibold text-white">
              {unreadCount}
            </span>
          ) : null}
        </Button>
      </DialogTrigger>

      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Recovery & Match Alerts</DialogTitle>
          <DialogDescription>
            Dispatched autonomously by the Recovery Coordinator Agent.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <span className="text-xs text-slate-300" aria-live="polite">
            {unreadCount} unread notification{unreadCount === 1 ? '' : 's'}
          </span>
          {unreadCount > 0 ? (
            <Button variant="ghost" size="sm" onClick={onMarkAllRead}>
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Mark all read
            </Button>
          ) : null}
        </div>

        <div className="space-y-2.5" aria-live="polite">
          {notifications.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-300">
              No notifications yet.
            </p>
          ) : (
            notifications.map((notif) => (
              <div
                key={notif.id}
                className={`rounded-lg border p-3 ${
                  notif.read
                    ? 'border-slate-800 bg-slate-950/60'
                    : 'border-indigo-500/40 bg-indigo-950/30'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={notif.read ? 'default' : 'indigo'}>
                    {notif.recipientRole}
                  </Badge>
                  <span className="text-[11px] text-slate-300">
                    {formatRelativeTime(notif.createdAt)}
                  </span>
                </div>
                <h3 className="mt-2 text-sm font-semibold text-slate-100">
                  {notif.title}
                </h3>
                <p className="mt-1 text-xs text-slate-300">{notif.message}</p>
                {notif.matchId ? (
                  <button
                    type="button"
                    onClick={() => onSelectMatch(notif.matchId!)}
                    className="mt-2 text-xs font-medium text-indigo-300 hover:text-indigo-200 focus-visible:underline"
                  >
                    Open in Recovery Desk
                  </button>
                ) : null}
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
