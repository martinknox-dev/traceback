import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.10] bg-[#111113] px-6 py-12 text-center',
        className,
      )}
    >
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg border border-white/[0.08] bg-[#141417] text-[#A1A1AA]">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="text-base font-medium tracking-[-0.015em] text-[#F4F4F5]">
        {title}
      </h2>
      <p className="mt-1.5 max-w-md text-sm text-[#A1A1AA]">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
