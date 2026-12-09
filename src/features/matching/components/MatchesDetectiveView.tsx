'use client';

import { useState } from 'react';
import {
  ArrowRightLeft,
  ChevronDown,
  ChevronUp,
  SearchCheck,
  ShieldCheck,
} from 'lucide-react';
import { AgentTraceTimeline } from '@/components/shared/AgentTraceTimeline';
import { CampusZoneBadge } from '@/components/shared/CampusZoneBadge';
import { ConfidenceMeter } from '@/components/shared/ConfidenceMeter';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { ItemTypeBadge, StatusBadge } from '@/components/shared/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { PublicMatchDTO } from '@/features/matching/schemas';
import { formatDateTime } from '@/lib/dateUtils';

interface MatchesDetectiveViewProps {
  matches: PublicMatchDTO[];
  selectedZoneId: string;
  onStartVerification: (matchId: string) => void;
}

export function MatchesDetectiveView({
  matches,
  selectedZoneId,
  onStartVerification,
}: MatchesDetectiveViewProps) {
  const [expandedTraceIds, setExpandedTraceIds] = useState<Record<string, boolean>>({});

  const visibleMatches = matches.filter((m) => {
    if (selectedZoneId === 'ALL') return true;
    return (
      m.lostItem.zoneId === selectedZoneId || m.foundItem.zoneId === selectedZoneId
    );
  });

  function toggleTrace(matchId: string) {
    setExpandedTraceIds((prev) => ({
      ...prev,
      [matchId]: !prev[matchId],
    }));
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Matches & Detective"
        description="Multi-signal fusion across visual semantics (50%), campus Haversine proximity (25%), and chronological plausibility (25%)."
      />

      {visibleMatches.length === 0 ? (
        <EmptyState
          icon={SearchCheck}
          title="No active matches in this filter"
          description="Submit a new Lost or Found report or clear the campus zone filter to view autonomous pairings."
        />
      ) : (
        <div className="space-y-4">
          {visibleMatches.map((match) => {
            const traceOpen = Boolean(expandedTraceIds[match.id]);
            const canVerify =
              match.status === 'MATCHED' || match.status === 'VERIFYING';

            return (
              <article
                key={match.id}
                className="rounded-xl border border-slate-800 bg-slate-900/80 p-5"
              >
                {/* Header Row */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Badge variant="indigo">
                      Overall Match: {match.overallScore}%
                    </Badge>
                    <StatusBadge status={match.status} />
                    <span className="font-mono text-xs text-slate-300">
                      ID: {match.id}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleTrace(match.id)}
                      aria-expanded={traceOpen}
                    >
                      {traceOpen ? (
                        <ChevronUp className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      )}
                      Agent Trace ({match.agentTrace.length})
                    </Button>
                    <Button
                      variant={canVerify ? 'emerald' : 'secondary'}
                      size="sm"
                      onClick={() => onStartVerification(match.id)}
                    >
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      {canVerify
                        ? 'Verify Ownership'
                        : 'Open Recovery Desk'}
                    </Button>
                  </div>
                </div>

                {/* Side-by-side comparison */}
                <div className="mt-4 grid gap-4 lg:grid-cols-12">
                  <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
                    {[match.lostItem, match.foundItem].map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-slate-800 bg-slate-950/75 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <ItemTypeBadge type={item.type} />
                          <span className="text-[11px] text-slate-300">
                            {formatDateTime(item.occurredAt)}
                          </span>
                        </div>
                        <div className="mt-3 flex gap-3">
                          <img
                            src={item.imageDataUrl}
                            alt={`${item.type} item: ${item.title}`}
                            className="h-16 w-20 shrink-0 rounded-lg border border-slate-800 object-cover"
                          />
                          <div className="min-w-0">
                            <h2 className="truncate text-sm font-semibold text-slate-100">
                              {item.title}
                            </h2>
                            <p className="mt-1 line-clamp-2 text-xs text-slate-300">
                              {item.publicSummary}
                            </p>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          <CampusZoneBadge zoneId={item.zoneId} />
                          <Badge>{item.brandOrModel}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Weighted Score Breakdown + AI Rationale */}
                  <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/75 p-4 lg:col-span-5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-indigo-200">
                      <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Detective Signal Breakdown</span>
                    </div>

                    <ConfidenceMeter
                      label="Visual & Semantic Similarity (50%)"
                      value={match.breakdown.visualSemantic}
                    />
                    <ConfidenceMeter
                      label="Campus Proximity (25%)"
                      value={match.breakdown.locationProximity}
                      detail={`${match.breakdown.distanceMeters}m`}
                    />
                    <ConfidenceMeter
                      label="Temporal Plausibility (25%)"
                      value={match.breakdown.temporalPlausibility}
                      detail={`${match.breakdown.hoursDelta >= 0 ? '+' : ''}${match.breakdown.hoursDelta}h`}
                    />

                    <p className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5 text-xs leading-relaxed text-slate-200">
                      {match.aiRationale}
                    </p>
                  </div>
                </div>

                {/* Expandable Agent Trace */}
                {traceOpen ? (
                  <div className="mt-4 border-t border-slate-800 pt-4">
                    <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-300">
                      Multi-Agent Execution Trace
                    </h3>
                    <AgentTraceTimeline steps={match.agentTrace} />
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
