'use client';

import { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, SearchCheck } from 'lucide-react';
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
  const [expandedTraceIds, setExpandedTraceIds] = useState<
    Record<string, boolean>
  >({});

  const visibleMatches = matches.filter((m) => {
    if (selectedZoneId === 'ALL') return true;
    return (
      m.lostItem.zoneId === selectedZoneId ||
      m.foundItem.zoneId === selectedZoneId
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
        kicker="Match Candidates"
        title="Matches"
        description="Candidate pairings scored across visual appearance, campus location, and timeline."
        className="border-b border-white/[0.08]"
      />

      {visibleMatches.length === 0 ? (
        <EmptyState
          icon={SearchCheck}
          title="No matches under this filter"
          description="Clear the active campus zone filter or submit a new Lost or Found report."
        />
      ) : (
        <div className="space-y-4">
          {visibleMatches.map((match, idx) => {
            const traceOpen = Boolean(expandedTraceIds[match.id]);
            const canVerify =
              match.status === 'MATCHED' || match.status === 'VERIFYING';
            const caseCode = `CASE-${String(idx + 1).padStart(2, '0')}`;

            return (
              <article
                key={match.id}
                className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#111113]"
              >
                {/* Case Header Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs font-medium text-[#F4F4F5]">
                      {caseCode}
                    </span>
                    <span className="text-[#8A8A93]" aria-hidden="true">
                      ·
                    </span>
                    <Badge variant="blue">{match.overallScore}% MATCH</Badge>
                    <StatusBadge status={match.status} />
                    <span className="hidden font-mono text-[11px] text-[#8A8A93] sm:inline">
                      {match.id}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => toggleTrace(match.id)}
                      aria-expanded={traceOpen}
                    >
                      <span>Execution Log ({match.agentTrace.length})</span>
                      {traceOpen ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </Button>
                    <Button
                      variant={canVerify ? 'default' : 'secondary'}
                      size="sm"
                      onClick={() => onStartVerification(match.id)}
                    >
                      <span>
                        {canVerify ? 'Verify Ownership' : 'Open Recovery Desk'}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                {/* Comparison Grid + Breakdown */}
                <div className="grid gap-px bg-white/[0.08] lg:grid-cols-12">
                  {/* Lost ↔ Found Pair */}
                  <div className="grid gap-px bg-white/[0.08] sm:grid-cols-2 lg:col-span-7">
                    {[match.lostItem, match.foundItem].map((item) => (
                      <div key={item.id} className="bg-[#111113] p-5">
                        <div className="flex items-center justify-between gap-2">
                          <ItemTypeBadge type={item.type} />
                          <span className="font-mono text-[11px] text-[#8A8A93]">
                            {formatDateTime(item.occurredAt)}
                          </span>
                        </div>
                        <div className="mt-3.5 flex gap-3.5">
                          <img
                            src={item.imageDataUrl}
                            alt={`${item.type} item: ${item.title}`}
                            className="h-14 w-14 shrink-0 rounded-lg border border-white/[0.08] bg-[#161619] object-cover"
                          />
                          <div className="min-w-0">
                            <h2 className="truncate text-sm font-medium text-[#F4F4F5]">
                              {item.title}
                            </h2>
                            <p className="mt-1 line-clamp-2 text-xs text-[#A1A1AA]">
                              {item.publicSummary}
                            </p>
                          </div>
                        </div>
                        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                          <CampusZoneBadge zoneId={item.zoneId} />
                          <span className="font-mono text-[11px] text-[#8A8A93]">
                            {item.brandOrModel}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Horizontal Score Breakdown & Summary */}
                  <div className="space-y-3.5 bg-[#111113] p-5 lg:col-span-5">
                    <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#8A8A93]">
                      Score Breakdown
                    </div>

                    <ConfidenceMeter
                      label="Visual & Semantic (50%)"
                      value={match.breakdown.visualSemantic}
                    />
                    <ConfidenceMeter
                      label="Campus Proximity (25%)"
                      value={match.breakdown.locationProximity}
                      detail={`${match.breakdown.distanceMeters}m`}
                    />
                    <ConfidenceMeter
                      label="Timeline Alignment (25%)"
                      value={match.breakdown.temporalPlausibility}
                      detail={`${match.breakdown.hoursDelta >= 0 ? '+' : ''}${match.breakdown.hoursDelta}h`}
                    />

                    <p className="rounded-lg border border-white/[0.08] bg-[#141417] p-3 text-xs leading-relaxed text-[#A1A1AA]">
                      {match.aiRationale}
                    </p>
                  </div>
                </div>

                {/* Collapsible Monochrome Execution Log */}
                {traceOpen ? (
                  <div className="border-t border-white/[0.08] bg-[#0E0E10] p-5">
                    <h3 className="mb-3 font-mono text-[11px] uppercase tracking-[0.12em] text-[#8A8A93]">
                      Agent Execution Log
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
