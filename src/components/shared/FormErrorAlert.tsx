import { AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FormErrorAlertProps {
  id?: string;
  message?: string | null;
  className?: string;
}

export function FormErrorAlert({ id, message, className }: FormErrorAlertProps) {
  if (!message) return null;
  return (
    <div
      id={id}
      role="alert"
      className={cn(
        'flex items-start gap-2.5 rounded-lg border border-[#F87171]/30 bg-[#F87171]/10 px-3.5 py-2.5 text-sm text-[#F87171]',
        className,
      )}
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
