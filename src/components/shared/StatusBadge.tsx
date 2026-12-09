import { Badge } from '@/components/ui/badge';
import type { ItemStatus, ItemType } from '@/features/items/schemas';
import { formatStatusLabel } from '@/lib/utils';

const STATUS_STYLE: Record<
  ItemStatus,
  {
    variant: 'default' | 'blue' | 'emerald' | 'amber' | 'rose';
    dotColor: string;
  }
> = {
  OPEN: { variant: 'default', dotColor: 'bg-[#A1A1AA]' },
  MATCHED: { variant: 'blue', dotColor: 'bg-[#60A5FA]' },
  VERIFYING: { variant: 'amber', dotColor: 'bg-[#F59E0B]' },
  VERIFIED: { variant: 'emerald', dotColor: 'bg-[#34D399]' },
  HANDOFF_SCHEDULED: { variant: 'blue', dotColor: 'bg-[#60A5FA]' },
  RECOVERED: { variant: 'emerald', dotColor: 'bg-[#34D399]' },
};

export function StatusBadge({ status }: { status: ItemStatus }) {
  const cfg = STATUS_STYLE[status];
  return (
    <Badge variant={cfg.variant}>
      <span
        className={`h-1.5 w-1.5 rounded-full ${cfg.dotColor}`}
        aria-hidden="true"
      />
      {formatStatusLabel(status)}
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
      {isLost ? 'Lost' : 'Found'}
    </Badge>
  );
}
