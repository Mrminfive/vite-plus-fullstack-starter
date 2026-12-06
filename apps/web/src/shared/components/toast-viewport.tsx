import { X } from 'lucide-react';
import { useToastActions, useToasts } from '@/shared/stores/toast';
import { cn } from '@/shared/utils/cn';

const TONE_CLASS = {
  info: 'bg-primary text-primary-foreground',
  success: 'bg-emerald-800 text-white',
  error: 'bg-red-800 text-white',
} as const;

export function ToastViewport() {
  const items = useToasts();
  const { dismiss } = useToastActions();

  if (items.length === 0) {
    return null;
  }

  return (
    <div className="fixed right-5 bottom-5 z-50 flex flex-col gap-2" aria-live="polite">
      {items.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={cn(
            'flex min-w-60 items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-sm shadow-lg',
            TONE_CLASS[toast.tone],
          )}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            className="inline-flex size-5 items-center justify-center rounded-sm opacity-80 transition-opacity hover:opacity-100 cursor-pointer"
            aria-label="Dismiss notification"
            onClick={() => dismiss(toast.id)}
          >
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
