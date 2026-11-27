import { useEffect, type ReactNode } from 'react';

import { useUiSound } from './lib/ui-sound';
import { cn } from './lib/utils';
import { Panel } from './panel';

export interface ModalProps {
  open: boolean;
  onClose?: () => void;
  title?: ReactNode;
  children: ReactNode;
  className?: string;
  closeButton?: boolean;
  closeLabel?: string;
  below?: ReactNode;
  scrimClassName?: string;
}

export function Modal({ open, onClose, title, children, className, closeButton, closeLabel = '닫기', below, scrimClassName }: ModalProps) {
  const playSound = useUiSound();

  useEffect(() => {
    if (!open) return;
    playSound('dialogOpen');
    return () => playSound('dialogClose');
  }, [open, playSound]);

  useEffect(() => {
    if (!open || !onClose) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.code === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <>
      <div data-component="Scrim" className={cn('fixed inset-0 z-40 bg-scrim', scrimClassName)} onPointerDown={() => onClose?.()} />
      <div className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 p-6">
        <Panel
          data-component="Modal"
          role="dialog"
          aria-modal="true"
          className={cn('pointer-events-auto relative flex max-h-full flex-col p-6 animate-window-in', className)}
        >
          {closeButton && onClose ? (
            <button
              type="button"
              aria-label={closeLabel}
              className="absolute -right-4 -top-4 flex h-12 w-12 cursor-pointer items-center justify-center rounded-[var(--radius)] border-[3px] border-solid border-border bg-secondary text-button text-text shadow-[0_4px_0_0_var(--color-secondary-shade)] active:translate-y-1 active:shadow-none"
              onClick={onClose}
            >
              ✕
            </button>
          ) : null}
          {title ? <h2 className="mb-4 text-title text-text text-drop">{title}</h2> : null}
          {children}
        </Panel>
        {below ? <div className="pointer-events-auto animate-window-in">{below}</div> : null}
      </div>
    </>
  );
}
