import { useToastActions, useToasts } from '../stores/toast';
import { cn } from '../utils/cn';

export function ToastViewport() {
  const items = useToasts();
  const { dismiss } = useToastActions();

  if (items.length === 0) {
    return null;
  }

  return (
    <div className="toast-viewport" aria-live="polite">
      {items.map((toast) => (
        <div key={toast.id} role="status" className={cn('toast', `toast-${toast.tone}`)}>
          <span>{toast.message}</span>
          <button
            type="button"
            className="toast-close"
            aria-label="Dismiss notification"
            onClick={() => dismiss(toast.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
