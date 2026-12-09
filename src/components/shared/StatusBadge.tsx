import { Badge } from '@/components/ui/badge';
import type { ItemStatus, ItemType } from '@/features/items/schemas';

const STATUS_STYLE: Record<
  ItemStatus,
  {
    label: string;
    variant: 'default' | 'blue' | 'emerald' | 'amber' | 'rose';
    dotColor: string;
  }
> = {
  OPEN: { label: 'OPEN', variant: 'default', dotColor: 'bg-[#A1A1AA]' },
  MATCHED: { label: 'MATCHED', variant: 'blue', dotColor: 'bg-[#60A5FA]' },
  VERIFYING: { label: 'VERIFYING', variant: 'amber', dotColor: 'bg-[#F59E0B]' },
  VERIFIED: { label: 'VERIFIED', variant: 'emerald', dotColor: 'bg-[#34D399]' },
  HANDOFF_SCHEDULED: {
    label: 'SCHEDULED',
    variant: 'blue',
    dotColor: 'bg-[#60A5FA]',
  },
  RECOVERED: {
    label: 'RECOVERED',
    variant: 'emerald',
    dotColor: 'bg-[#34D399]',
  },
};

export function StatusBadge({ status }: { status: ItemStatus }) {
  const cfg = STATUS_STYLE[status];
  return (
    <Badge variant={cfg.variant}>
      <span
        className={`h-1.5 w-1.5 rounded-full ${cfg.dotColor}`}
        aria-hidden="true"
      />
      {cfg.label}
    </Badge>
  );
}

export function ItemTypeBadge({ type }: { type: ItemType }) {
  const isLost = type === 'LOST';
  return (
    <Badge variant={isLost ? 'amber' : 'emerald'}>
      <span
        className={`h-1.5 w-1.5 rounded-full ${isLost ? 'bg-[#F59E0B]' : 'bg-[#34D399]'}`}
        aria-hidden="true"
      />
      {isLost ? 'LOST' : 'FOUND'}
    </Badge>
  );
}
