import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4F4F5] disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default:
          'bg-[#F4F4F5] text-[#09090B] hover:bg-white border border-[#F4F4F5]',
        secondary:
          'bg-[#18181B] text-[#F4F4F5] hover:bg-[#222226] border border-white/[0.12]',
        outline:
          'border border-white/[0.12] bg-transparent text-[#F4F4F5] hover:bg-[#18181B] hover:border-white/[0.20]',
        ghost:
          'text-[#A1A1AA] hover:bg-[#18181B] hover:text-[#F4F4F5]',
        emerald:
          'bg-[#F4F4F5] text-[#09090B] hover:bg-white border border-[#F4F4F5]',
        destructive:
          'bg-[#F87171]/15 text-[#F87171] hover:bg-[#F87171]/25 border border-[#F87171]/30',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 rounded-md px-3 text-xs',
        lg: 'h-10 rounded-lg px-5 text-sm',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type = 'button', ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : type}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';
