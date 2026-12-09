'use client';

import type { PublicItemDTO } from '@/features/items/schemas';
import { CAMPUS_ZONES } from '@/lib/campusZones';
import { cn } from '@/lib/utils';

interface CampusZoneMapProps {
  items: PublicItemDTO[];
  selectedZoneId: string;
  onSelectZone: (zoneId: string) => void;
}

const BUILDING_FOOTPRINTS = [
  { id: 'central-library', x: 40, y: 29, w: 16, h: 12 },
  { id: 'main-cafeteria', x: 22, y: 49, w: 15, h: 11 },
  { id: 'tech-block-a', x: 61, y: 19, w: 15, h: 11 },
  { id: 'innovation-lab', x: 43, y: 10, w: 14, h: 10 },
  { id: 'auditorium', x: 46, y: 63, w: 16, h: 11 },
  { id: 'sports-complex', x: 9, y: 67, w: 15, h: 12 },
  { id: 'main-gate-security', x: 78, y: 40, w: 13, h: 10 },
  { id: 'bus-bay', x: 8, y: 36, w: 13, h: 10 },
] as const;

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
    <section aria-labelledby="campus-zones-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-3">
          <h2
            id="campus-zones-heading"
            className="text-base font-semibold tracking-[-0.015em] text-[#F4F4F5]"
          >
            Campus Zones
          </h2>
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#8A8A93]">
            8 Sites
          </span>
        </div>
        {selectedZoneId !== 'ALL' ? (
          <button
            type="button"
            onClick={() => onSelectZone('ALL')}
            className="rounded-md border border-white/[0.12] bg-[#18181B] px-2.5 py-1 font-mono text-[11px] text-[#F4F4F5] transition-colors hover:border-white/[0.24] hover:bg-[#222226]"
          >
            Clear filter
          </button>
        ) : null}
      </div>

      <div className="grid overflow-hidden rounded-xl border border-white/[0.08] bg-[#111113] lg:grid-cols-12">
        {/* Left: Minimal Architectural Site Plan (hidden on very narrow phones to prevent pin overlap) */}
        <div className="relative hidden bg-[#0E0E10] p-4 sm:block lg:col-span-7">
          <div className="relative aspect-[16/10] w-full">
            <svg
              viewBox="0 0 100 88"
              className="h-full w-full"
              role="img"
              aria-label="Architectural site plan of 8 campus zones"
            >
              <defs>
                <pattern
                  id="arch-dot-grid"
                  width="5"
                  height="5"
                  patternUnits="userSpaceOnUse"
                >
                  <circle cx="0.8" cy="0.8" r="0.35" fill="rgba(255,255,255,0.09)" />
                </pattern>
              </defs>
              <rect width="100" height="88" fill="url(#arch-dot-grid)" />

              {/* Orthogonal campus walkways */}
              <path
                d="M14 41 H84 M48 15 V69 M29 41 V54 H16 V67 M48 24 H68"
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="0.7"
              />

              {/* Geometric building footprints */}
              {BUILDING_FOOTPRINTS.map((b) => {
                const isSelected = selectedZoneId === b.id;
                return (
                  <rect
                    key={b.id}
                    x={b.x}
                    y={b.y}
                    width={b.w}
                    height={b.h}
                    rx="1"
                    fill={isSelected ? '#1E1E22' : '#161619'}
                    stroke={
                      isSelected
                        ? 'rgba(244,244,245,0.55)'
                        : 'rgba(255,255,255,0.09)'
                    }
                    strokeWidth={isSelected ? '0.6' : '0.4'}
                  />
                );
              })}
            </svg>

            {/* Architectural corner scale marker */}
            <div className="pointer-events-none absolute left-1.5 top-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A8A93]">
              CAMPUS NORTH · 1:2500
            </div>

            {/* Interactive Zone Nodes */}
            {CAMPUS_ZONES.map((zone) => {
              const counts = countByZone.get(zone.id) ?? { lost: 0, found: 0 };
              const total = counts.lost + counts.found;
              const isSelected = selectedZoneId === zone.id;

              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => onSelectZone(isSelected ? 'ALL' : zone.id)}
                  aria-pressed={isSelected}
                  aria-label={`${zone.name}: ${counts.lost} lost, ${counts.found} found`}
                  style={{
                    left: `${zone.mapX}%`,
                    top: `${zone.mapY}%`,
                  }}
                  className={cn(
                    'absolute -translate-x-1/2 -translate-y-1/2 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4F4F5]',
                    isSelected
                      ? 'z-20 border-[#F4F4F5] bg-[#F4F4F5] text-[#09090B]'
                      : total > 0
                        ? 'z-10 border-white/[0.16] bg-[#18181B] text-[#F4F4F5] hover:border-[#F59E0B]/70'
                        : 'border-white/[0.08] bg-[#111113] text-[#A1A1AA] hover:border-white/[0.20] hover:text-[#F4F4F5]',
                  )}
                >
                  <span className="flex items-center gap-1.5 whitespace-nowrap">
                    <span>{zone.shortName}</span>
                    {total > 0 ? (
                      <span
                        className={cn(
                          'font-mono text-[10px] tabular-nums',
                          isSelected ? 'text-[#09090B]' : 'text-[#A1A1AA]',
                        )}
                      >
                        {total}
                      </span>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Scannable Hairline Directory List */}
        <div className="divide-y divide-white/[0.06] border-t border-white/[0.08] lg:col-span-5 lg:border-l lg:border-t-0">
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
                  'flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#F4F4F5]',
                  isSelected
                    ? 'bg-[#18181B] text-[#F4F4F5]'
                    : 'bg-[#111113] hover:bg-[#18181B]',
                )}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {isSelected ? (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]"
                        aria-hidden="true"
                      />
                    ) : null}
                    <span className="truncate text-sm font-medium text-[#F4F4F5]">
                      {zone.name}
                    </span>
                  </div>
                  <div className="truncate text-xs text-[#8A8A93]">
                    {zone.building}
                  </div>
                </div>
                <div className="shrink-0 font-mono text-xs tabular-nums">
                  <span className={counts.lost > 0 ? 'text-[#F59E0B]' : 'text-[#8A8A93]'}>
                    {counts.lost}L
                  </span>
                  <span className="mx-1.5 text-[#8A8A93]" aria-hidden="true">
                    ·
                  </span>
                  <span className={counts.found > 0 ? 'text-[#34D399]' : 'text-[#8A8A93]'}>
                    {counts.found}F
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
