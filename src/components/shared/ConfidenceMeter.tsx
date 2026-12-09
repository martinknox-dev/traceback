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
      ? 'bg-[#34D399]'
      : clamped >= 50
        ? 'bg-[#60A5FA]'
        : 'bg-[#F59E0B]';

  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[#A1A1AA]">{label}</span>
        <span className="font-mono tabular-nums text-[#F4F4F5]">
          {clamped}%
          {detail ? (
            <span className="ml-1.5 text-[#8A8A93]">({detail})</span>
          ) : null}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 w-full overflow-hidden rounded-full bg-[#18181B]"
      >
        <div
          className={cn('h-full rounded-full transition-all', barColor)}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
