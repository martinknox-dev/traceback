'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, Compass, MapPin, Search } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { PublicItemDTO } from '@/features/items/schemas';
import type { PublicMatchDTO } from '@/features/matching/schemas';
import { getCampusZoneOrDefault } from '@/lib/campusZones';
import { formatRelativeTime } from '@/lib/dateUtils';
import { CampusZoneMap } from './CampusZoneMap';

interface CommandCenterViewProps {
  items: PublicItemDTO[];
  matches: PublicMatchDTO[];
  selectedZoneId: string;
  onSelectZone: (zoneId: string) => void;
  onNavigateMatches: () => void;
  onTryGuidedDemo: () => void;
}

function padCount(n: number): string {
  return String(n).padStart(2, '0');
}

export function CommandCenterView({
  items,
  matches,
  selectedZoneId,
  onSelectZone,
  onNavigateMatches,
  onTryGuidedDemo,
}: CommandCenterViewProps) {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'LOST' | 'FOUND'>('ALL');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim().toLowerCase());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const activeLostCount = items.filter(
    (i) => i.type === 'LOST' && i.status !== 'RECOVERED',
  ).length;
  const activeFoundCount = items.filter(
    (i) => i.type === 'FOUND' && i.status !== 'RECOVERED',
  ).length;
  const activeMatchCount = matches.filter(
    (m) => m.status !== 'RECOVERED',
  ).length;
  const recoveredCount = matches.filter((m) => m.status === 'RECOVERED').length;

  const filteredItems = items.filter((item) => {
    if (selectedZoneId !== 'ALL' && item.zoneId !== selectedZoneId) return false;
    if (typeFilter !== 'ALL' && item.type !== typeFilter) return false;
    if (debouncedQuery) {
      const hay = `${item.title} ${item.publicSummary} ${item.brandOrModel} ${item.semanticTags.join(' ')}`.toLowerCase();
      if (!hay.includes(debouncedQuery)) return false;
    }
    return true;
  });

  const metrics = [
    { label: 'Lost Reports', value: padCount(activeLostCount) },
    { label: 'Found Inventory', value: padCount(activeFoundCount) },
    { label: 'Active Matches', value: padCount(activeMatchCount) },
    { label: 'Recovered', value: padCount(recoveredCount) },
  ];

  return (
    <div className="space-y-8">
      {/* Editorial Header + Inline Hairline Metric Bar */}
      <section>
        <PageHeader
          kicker="Archive Overview"
          title="Campus Lost & Found"
          description="Report missing belongings, review AI-matched leads, and verify ownership before pickup."
          actions={
            <Button variant="secondary" onClick={onTryGuidedDemo}>
              <span>Run Guided Demo</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          }
        />

        <div
          aria-label="Archive metrics"
          className="grid grid-cols-2 divide-y divide-white/[0.08] border-y border-white/[0.08] md:grid-cols-4 md:divide-x md:divide-y-0"
        >
          {metrics.map((metric) => (
            <div key={metric.label} className="px-4 py-4 first:pl-0">
              <div className="font-mono text-2xl font-medium tabular-nums text-[#F4F4F5]">
                {metric.value}
              </div>
              <div className="mt-1 font-mono text-[11px] uppercase tracking-[0.12em] text-[#8A8A93]">
                {metric.label}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Architectural Campus Site Plan & Zone Index */}
      <CampusZoneMap
        items={items}
        selectedZoneId={selectedZoneId}
        onSelectZone={onSelectZone}
      />

      {/* Archival Item Ledger */}
      <section aria-labelledby="item-ledger-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="item-ledger-heading"
              className="text-base font-semibold tracking-[-0.015em] text-[#F4F4F5]"
            >
              Item Ledger
            </h2>
            <p className="mt-0.5 text-xs text-[#8A8A93]">
              Ownership clues stay private on the server
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <label htmlFor="ledger-search" className="sr-only">
                Search reported items
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#8A8A93]"
                aria-hidden="true"
              />
              <Input
                id="ledger-search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search item, brand, tag..."
                className="h-9 w-56 pl-9"
              />
            </div>

            <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#141417] p-0.5">
              {(['ALL', 'LOST', 'FOUND'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTypeFilter(mode)}
                  aria-pressed={typeFilter === mode}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    typeFilter === mode
                      ? 'bg-[#222226] text-[#F4F4F5]'
                      : 'text-[#8A8A93] hover:text-[#F4F4F5]'
                  }`}
                >
                  {mode === 'ALL' ? 'All' : mode === 'LOST' ? 'Lost' : 'Found'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <EmptyState
            icon={Compass}
            title="No items match these filters"
            description="Reset the zone or search filter, or submit a new report."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setSearchInput('');
                  setTypeFilter('ALL');
                  onSelectZone('ALL');
                }}
              >
                Clear filters
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.08] md:grid-cols-2">
            {filteredItems.map((item) => {
              const isLost = item.type === 'LOST';
              const dotClass =
                item.status === 'RECOVERED' || item.status === 'VERIFIED'
                  ? 'bg-[#34D399]'
                  : isLost
                    ? 'bg-[#F59E0B]'
                    : item.status === 'MATCHED'
                      ? 'bg-[#60A5FA]'
                      : 'bg-[#34D399]';
              const zone = getCampusZoneOrDefault(item.zoneId);

              return (
                <article
                  key={item.id}
                  className="flex gap-4 bg-[#111113] p-5 transition-colors hover:bg-[#151518]"
                >
                  <img
                    src={item.imageDataUrl}
                    alt={`${item.title} (${item.category.toLowerCase().replace('_', ' ')})`}
                    className="h-[52px] w-[52px] shrink-0 rounded-lg border border-white/[0.08] bg-[#161619] object-cover"
                  />

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                      <div className="flex items-center gap-1.5 text-[#A1A1AA]">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${dotClass}`}
                          aria-hidden="true"
                        />
                        <span
                          className={
                            isLost ? 'text-[#F59E0B]' : 'text-[#34D399]'
                          }
                        >
                          {item.type}
                        </span>
                        <span className="text-[#8A8A93]" aria-hidden="true">
                          ·
                        </span>
                        <span>{item.status}</span>
                      </div>
                      <span className="tabular-nums text-[#8A8A93]">
                        {formatRelativeTime(item.occurredAt)}
                      </span>
                    </div>

                    <h3 className="truncate text-[15px] font-medium text-[#F4F4F5]">
                      {item.title}
                    </h3>
                    <p className="truncate text-xs text-[#A1A1AA]">
                      {item.publicSummary}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-1.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-[#8A8A93]">
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{zone.name}</span>
                      </span>

                      {item.status === 'MATCHED' ? (
                        <button
                          type="button"
                          onClick={onNavigateMatches}
                          className="inline-flex items-center gap-1 font-medium text-[#F4F4F5] hover:underline"
                        >
                          <span>Inspect Match</span>
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
