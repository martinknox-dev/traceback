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
        'inline-flex items-center gap-1.5 text-xs text-[#A1A1AA]',
        className,
      )}
    >
      <MapPin className="h-3.5 w-3.5 text-[#8A8A93]" aria-hidden="true" />
      <span>{zone.name}</span>
    </span>
  );
}
