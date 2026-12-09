import type { AgentName, AgentTraceStep } from '@/features/items/schemas';
import { formatRelativeTime } from '@/lib/dateUtils';

const AGENT_LABELS: Record<AgentName, string> = {
  IntakeVisionAgent: 'intake.vision',
  MatchingDetectiveAgent: 'matching.engine',
  VerificationAgent: 'ownership.verify',
  RecoveryCoordinatorAgent: 'recovery.desk',
};

export function AgentTraceTimeline({ steps }: { steps: AgentTraceStep[] }) {
  if (steps.length === 0) return null;

  return (
    <ol className="divide-y divide-white/[0.06] overflow-hidden rounded-lg border border-white/[0.08] bg-[#141417]">
      {steps.map((step, index) => {
        const isLive = step.status === 'COMPLETED';
        return (
          <li
            key={`${step.agentName}-${step.timestamp}-${index}`}
            className="flex flex-col gap-1 px-3.5 py-2.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${isLive ? 'bg-[#34D399]' : 'bg-[#60A5FA]'}`}
                  aria-hidden="true"
                />
                <span className="font-mono text-xs font-medium text-[#F4F4F5]">
                  {AGENT_LABELS[step.agentName]}
                </span>
                <span className="text-xs text-[#A1A1AA]">{step.action}</span>
              </div>
              <p className="mt-0.5 pl-3.5 text-xs text-[#8A8A93]">
                {step.summary}
              </p>
            </div>
            <div className="shrink-0 pl-3.5 font-mono text-[11px] tabular-nums text-[#8A8A93] sm:pl-0">
              {step.durationMs}ms · {formatRelativeTime(step.timestamp)}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
