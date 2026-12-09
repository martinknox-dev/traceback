import * as React from 'react';
import { cn } from '@/lib/utils';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', ...props }, ref) => {
    return (
      <input
        type={type}
        ref={ref}
        className={cn(
          'flex h-10 w-full rounded-lg border border-white/[0.10] bg-[#141417] px-3 py-2 text-sm text-[#F4F4F5] placeholder:text-[#8A8A93] transition-colors hover:border-white/[0.16] focus:border-white/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4F4F5] disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-[#F87171]',
          className,
        )}
        {...props}
      />
    );
  },
);
Input.displayName = 'Input';
