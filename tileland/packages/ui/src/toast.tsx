import { cn } from './lib/utils';

export interface ToastItem {
  id: number;
  text: string;
  tone: 'info' | 'danger' | 'gem';
}

export function ToastStack({ toasts }: { toasts: ToastItem[] }) {
  return (
    <div className="pointer-events-none fixed left-1/2 top-4 z-50 flex -translate-x-1/2 flex-col items-center gap-2">
      {toasts.map(toast => (
        <div
          key={toast.id}
          data-component="Toast"
          className={cn(
            'animate-toast-in rounded-[var(--radius)] border-[3px] border-solid bg-panel px-4 py-2 text-body text-text text-drop',
            toast.tone === 'danger' ? 'border-danger' : toast.tone === 'gem' ? 'border-gem' : 'border-border'
          )}
        >
          {toast.text}
        </div>
      ))}
    </div>
  );
}
