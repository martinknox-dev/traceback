'use client';

import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Play,
  PlusCircle,
  Search,
  Sparkles,
} from 'lucide-react';
import { CampusZoneBadge } from '@/components/shared/CampusZoneBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { ItemTypeBadge, StatusBadge } from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { PublicItemDTO } from '@/features/items/schemas';
import type { PublicMatchDTO } from '@/features/matching/schemas';
import { formatRelativeTime } from '@/lib/dateUtils';
import { CampusZoneMap } from './CampusZoneMap';

interface CommandCenterViewProps {
  items: PublicItemDTO[];
  matches: PublicMatchDTO[];
  selectedZoneId: string;
  onSelectZone: (zoneId: string) => void;
  onNavigateReport: () => void;
  onNavigateMatches: () => void;
  onTryGuidedDemo: () => void;
}

export function CommandCenterView({
  items,
  matches,
  selectedZoneId,
  onSelectZone,
  onNavigateReport,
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
  const autonomousMatchCount = matches.filter(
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

  const kpis = [
    {
      label: 'Active Lost Reports',
      value: activeLostCount,
      hint: 'Awaiting match or pickup',
      accent: 'text-amber-300',
    },
    {
      label: 'Active Found Inventory',
      value: activeFoundCount,
      hint: 'Secured with hidden clues',
      accent: 'text-emerald-300',
    },
    {
      label: 'Autonomous Matches',
      value: autonomousMatchCount,
      hint: 'Scored by Detective Agent',
      accent: 'text-indigo-300',
    },
    {
      label: 'Verified Recoveries',
      value: recoveredCount,
      hint: 'Completed via QR Handoff',
      accent: 'text-emerald-300',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campus Lost & Found Command Center"
        description="Multimodal intake, spatiotemporal matching, and anti-fraud ownership verification coordinated across campus pickup desks."
        actions={
          <>
            <Button variant="emerald" onClick={onTryGuidedDemo}>
              <Play className="h-4 w-4" aria-hidden="true" />
              Try Guided Verification Demo
            </Button>
            <Button onClick={onNavigateReport}>
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              Report Lost or Found
            </Button>
          </>
        }
      />

      {/* KPI Summary Strip */}
      <section aria-label="Recovery metrics" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-slate-800 bg-slate-900/80 p-4"
          >
            <p className="text-xs font-medium text-slate-300">{kpi.label}</p>
            <p className={`mt-2 text-3xl font-semibold tabular-nums ${kpi.accent}`}>
              {kpi.value}
            </p>
            <p className="mt-1 text-xs text-slate-300">{kpi.hint}</p>
          </div>
        ))}
      </section>

      {/* Interactive Campus Zone Radar */}
      <CampusZoneMap
        items={items}
        selectedZoneId={selectedZoneId}
        onSelectZone={onSelectZone}
      />

      {/* Active Ledger */}
      <section
        aria-labelledby="active-ledger-heading"
        className="rounded-xl border border-slate-800 bg-slate-900/75 p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="active-ledger-heading"
              className="text-base font-semibold text-slate-100"
            >
              Campus Item Ledger
            </h2>
            <p className="text-xs text-slate-300">
              All public records omit private distinguishing clues (`hiddenAttributes`) to protect ownership checks.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <label htmlFor="ledger-search" className="sr-only">
                Search reported items
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <Input
                id="ledger-search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search item, brand, tag..."
                className="w-56 pl-9"
              />
            </div>

            <div className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-0.5">
              {(['ALL', 'LOST', 'FOUND'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTypeFilter(mode)}
                  aria-pressed={typeFilter === mode}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    typeFilter === mode
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-300 hover:text-white'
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
            className="mt-5"
            icon={Compass}
            title="No items match the current filters"
            description="Clear the zone or search filter, or submit a new Lost or Found report."
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setSearchInput('');
                  setTypeFilter('ALL');
                  onSelectZone('ALL');
                }}
              >
                Reset filters
              </Button>
            }
          />
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {filteredItems.map((item) => (
              <article
                key={item.id}
                className="flex gap-4 rounded-xl border border-slate-800 bg-slate-950/75 p-4 transition-colors hover:border-slate-700"
              >
                <img
                  src={item.imageDataUrl}
                  alt={`${item.title} (${item.category.toLowerCase().replace('_', ' ')})`}
                  className="h-20 w-24 shrink-0 rounded-lg border border-slate-800 bg-slate-900 object-cover"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ItemTypeBadge type={item.type} />
                      <StatusBadge status={item.status} />
                    </div>
                    <span className="text-xs text-slate-300">
                      {formatRelativeTime(item.occurredAt)}
                    </span>
                  </div>

                  <h3 className="truncate text-sm font-semibold text-slate-100">
                    {item.title}
                  </h3>
                  <p className="line-clamp-2 text-xs text-slate-300">
                    {item.publicSummary}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <CampusZoneBadge zoneId={item.zoneId} />
                    <div className="flex items-center gap-2">
                      {item.hasHiddenClues ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Clues Protected
                        </span>
                      ) : null}
                      {item.status === 'MATCHED' ? (
                        <button
                          type="button"
                          onClick={onNavigateMatches}
                          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-300 hover:text-indigo-200 focus-visible:underline"
                        >
                          <Sparkles className="h-3 w-3" aria-hidden="true" />
                          Inspect Match
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
