import { Badge } from '@/components/ui/badge';
import type { ItemStatus, ItemType } from '@/features/items/schemas';

const STATUS_STYLE: Record<
  ItemStatus,
  { label: string; variant: 'default' | 'indigo' | 'emerald' | 'amber' | 'rose' }
> = {
  OPEN: { label: 'Open', variant: 'default' },
  MATCHED: { label: 'Matched', variant: 'indigo' },
  VERIFYING: { label: 'Verifying', variant: 'amber' },
  VERIFIED: { label: 'Verified', variant: 'emerald' },
  HANDOFF_SCHEDULED: { label: 'Handoff Scheduled', variant: 'indigo' },
  RECOVERED: { label: 'Recovered', variant: 'emerald' },
};

export function StatusBadge({ status }: { status: ItemStatus }) {
  const cfg = STATUS_STYLE[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function ItemTypeBadge({ type }: { type: ItemType }) {
  return (
    <Badge variant={type === 'LOST' ? 'amber' : 'emerald'}>
      {type === 'LOST' ? 'Lost Report' : 'Found Item'}
    </Badge>
  );
}
