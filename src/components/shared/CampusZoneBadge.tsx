import { MapPin } from 'lucide-react';
import { getCampusZoneOrDefault } from '@/lib/campusZones';
import { cn } from '@/lib/utils';

interface CampusZoneBadgeProps {
  zoneId: string;
  className?: string;
}

export function CampusZoneBadge({ zoneId, className }: CampusZoneBadgeProps) {
  const zone = getCampusZoneOrDefault(zoneId);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-xs text-slate-200',
        className,
      )}
    >
      <MapPin className="h-3 w-3 text-indigo-300" aria-hidden="true" />
      <span>{zone.name}</span>
    </span>
  );
}
