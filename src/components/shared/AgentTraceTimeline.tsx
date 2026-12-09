import { CheckCircle2, Cpu, ShieldCheck, Sparkles } from 'lucide-react';
import type { AgentName, AgentTraceStep } from '@/features/items/schemas';
import { formatRelativeTime } from '@/lib/dateUtils';
import { Badge } from '@/components/ui/badge';

const AGENT_LABELS: Record<AgentName, string> = {
  IntakeVisionAgent: 'Intake & Vision Agent',
  MatchingDetectiveAgent: 'Matching Detective Agent',
  VerificationAgent: 'Ownership Verification Agent',
  RecoveryCoordinatorAgent: 'Recovery Coordinator Agent',
};

const AGENT_ICONS: Record<AgentName, typeof Cpu> = {
  IntakeVisionAgent: Sparkles,
  MatchingDetectiveAgent: Cpu,
  VerificationAgent: ShieldCheck,
  RecoveryCoordinatorAgent: CheckCircle2,
};

export function AgentTraceTimeline({ steps }: { steps: AgentTraceStep[] }) {
  if (steps.length === 0) return null;

  return (
    <ol className="space-y-3 border-l border-slate-700 pl-4">
      {steps.map((step, index) => {
        const Icon = AGENT_ICONS[step.agentName];
        return (
          <li key={`${step.agentName}-${step.timestamp}-${index}`} className="relative">
            <span
              className="absolute -left-[25px] top-1 flex h-4 w-4 items-center justify-center rounded-full border border-indigo-400/60 bg-slate-950 text-indigo-300"
              aria-hidden="true"
            >
              <Icon className="h-2.5 w-2.5" />
            </span>
            <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-indigo-200">
                  {AGENT_LABELS[step.agentName]}
                </span>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={step.status === 'COMPLETED' ? 'emerald' : 'default'}
                  >
                    {step.status === 'COMPLETED' ? 'Gemini / Verified' : 'Deterministic'}
                  </Badge>
                  <span className="font-mono text-xs text-slate-300">
                    {step.durationMs}ms · {formatRelativeTime(step.timestamp)}
                  </span>
                </div>
              </div>
              <p className="mt-1 text-xs font-medium text-slate-200">
                {step.action}
              </p>
              <p className="mt-0.5 text-xs text-slate-300">{step.summary}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
