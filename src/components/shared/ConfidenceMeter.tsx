import { clampScore, cn } from '@/lib/utils';

interface ConfidenceMeterProps {
  label: string;
  value: number;
  detail?: string;
  className?: string;
}

export function ConfidenceMeter({
  label,
  value,
  detail,
  className,
}: ConfidenceMeterProps) {
  const clamped = clampScore(value);
  const barColor =
    clamped >= 75
      ? 'bg-emerald-500'
      : clamped >= 50
        ? 'bg-indigo-500'
        : 'bg-amber-500';

  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-200">{label}</span>
        <span className="font-mono text-slate-200">
          {clamped}%
          {detail ? (
            <span className="ml-1.5 font-sans text-slate-300">({detail})</span>
          ) : null}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 w-full overflow-hidden rounded-full bg-slate-800"
      >
        <div
          className={cn('h-full rounded-full transition-all', barColor)}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
