import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium tracking-tight transition-colors',
  {
    variants: {
      variant: {
        default: 'border-white/[0.08] bg-[#18181B] text-[#A1A1AA]',
        blue: 'border-[#60A5FA]/25 bg-[#60A5FA]/10 text-[#60A5FA]',
        emerald: 'border-[#34D399]/25 bg-[#34D399]/10 text-[#34D399]',
        amber: 'border-[#F59E0B]/25 bg-[#F59E0B]/10 text-[#F59E0B]',
        rose: 'border-[#F87171]/25 bg-[#F87171]/10 text-[#F87171]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
