'use client';

import { MapPin } from 'lucide-react';
import type { PublicItemDTO } from '@/features/items/schemas';
import { CAMPUS_ZONES } from '@/lib/campusZones';
import { cn } from '@/lib/utils';

interface CampusZoneMapProps {
  items: PublicItemDTO[];
  selectedZoneId: string;
  onSelectZone: (zoneId: string) => void;
}

export function CampusZoneMap({
  items,
  selectedZoneId,
  onSelectZone,
}: CampusZoneMapProps) {
  const countByZone = new Map<string, { lost: number; found: number }>();
  for (const item of items) {
    if (item.status === 'RECOVERED') continue;
    const prev = countByZone.get(item.zoneId) ?? { lost: 0, found: 0 };
    if (item.type === 'LOST') prev.lost += 1;
    else prev.found += 1;
    countByZone.set(item.zoneId, prev);
  }

  return (
    <section
      aria-labelledby="campus-map-heading"
      className="rounded-xl border border-slate-800 bg-slate-900/75 p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="campus-map-heading"
            className="text-base font-semibold text-slate-100"
          >
            Campus Zone Radar
          </h2>
          <p className="text-xs text-slate-300">
            Select a campus building or transit zone to filter active reports and matches.
          </p>
        </div>
        {selectedZoneId !== 'ALL' ? (
          <button
            type="button"
            onClick={() => onSelectZone('ALL')}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            Show all 8 zones
          </button>
        ) : null}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        {/* Schematic Interactive Map */}
        <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-3 lg:col-span-7">
          <div className="relative aspect-[16/10] w-full">
            <svg
              viewBox="0 0 100 90"
              className="h-full w-full"
              role="img"
              aria-label="Schematic map of 8 campus zones"
            >
              {/* Grid and campus walkways */}
              <defs>
                <pattern
                  id="campus-grid"
                  width="10"
                  height="10"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 10 0 L 0 0 0 10"
                    fill="none"
                    stroke="#1e293b"
                    strokeWidth="0.35"
                  />
                </pattern>
              </defs>
              <rect width="100" height="90" fill="url(#campus-grid)" rx="3" />
              {/* Main campus pathways */}
              <path
                d="M14 42 L48 36 L68 26 M48 36 L50 16 M48 36 L30 56 L16 74 M48 36 L54 70 M48 36 L84 46"
                fill="none"
                stroke="#334155"
                strokeWidth="0.9"
                strokeDasharray="1.8 1.4"
              />
              <circle
                cx="48"
                cy="36"
                r="26"
                fill="none"
                stroke="#1e293b"
                strokeWidth="0.7"
              />
            </svg>

            {/* Keyboard-accessible Zone Pins overlaid cleanly */}
            {CAMPUS_ZONES.map((zone) => {
              const counts = countByZone.get(zone.id) ?? { lost: 0, found: 0 };
              const total = counts.lost + counts.found;
              const isSelected = selectedZoneId === zone.id;
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() =>
                    onSelectZone(isSelected ? 'ALL' : zone.id)
                  }
                  aria-pressed={isSelected}
                  aria-label={`${zone.name}: ${counts.lost} lost, ${counts.found} found`}
                  style={{
                    left: `${zone.mapX}%`,
                    top: `${zone.mapY}%`,
                  }}
                  className={cn(
                    'group absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400',
                    isSelected
                      ? 'z-20 border-indigo-300 bg-indigo-600 text-white shadow-lg'
                      : total > 0
                        ? 'z-10 border-slate-600 bg-slate-900/95 text-slate-100 hover:border-indigo-400'
                        : 'border-slate-700 bg-slate-900/80 text-slate-300 hover:border-slate-500',
                  )}
                >
                  <span className="flex items-center gap-1 whitespace-nowrap">
                    <MapPin
                      className={cn(
                        'h-3 w-3',
                        isSelected ? 'text-white' : 'text-indigo-300',
                      )}
                      aria-hidden="true"
                    />
                    <span>{zone.shortName}</span>
                    {total > 0 ? (
                      <span className="rounded-full bg-slate-800 px-1.5 text-[10px] text-indigo-200">
                        {total}
                      </span>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Zone Quick-Filter Directory */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:col-span-5">
          {CAMPUS_ZONES.map((zone) => {
            const counts = countByZone.get(zone.id) ?? { lost: 0, found: 0 };
            const isSelected = selectedZoneId === zone.id;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => onSelectZone(isSelected ? 'ALL' : zone.id)}
                aria-pressed={isSelected}
                className={cn(
                  'flex flex-col justify-between rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400',
                  isSelected
                    ? 'border-indigo-400 bg-indigo-950/50 text-white'
                    : 'border-slate-800 bg-slate-950/70 text-slate-200 hover:border-slate-700 hover:bg-slate-900',
                )}
              >
                <div>
                  <div className="text-xs font-semibold text-slate-100">
                    {zone.name}
                  </div>
                  <div className="text-[11px] text-slate-300">{zone.building}</div>
                </div>
                <div className="mt-2 flex items-center gap-2 text-[11px]">
                  <span className="text-amber-300">{counts.lost} lost</span>
                  <span className="text-slate-600" aria-hidden="true">
                    /
                  </span>
                  <span className="text-emerald-300">{counts.found} found</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
