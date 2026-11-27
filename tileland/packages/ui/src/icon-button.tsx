import type { ButtonHTMLAttributes, ReactNode } from 'react';

import { useUiSound } from './lib/ui-sound';
import { cn } from './lib/utils';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: ReactNode;
  badge?: number;
  label: string;
}

export function IconButton({ icon, badge, label, className, onPointerDown, ...props }: IconButtonProps) {
  const playSound = useUiSound();
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'relative flex h-12 w-12 items-center justify-center rounded-[var(--radius)] border-[3px] border-solid border-border bg-panel text-text shadow-[0_4px_0_0_var(--color-secondary-shade)] transition-[transform,box-shadow] duration-[120ms] ease-out active:translate-y-1 active:shadow-none cursor-pointer',
        className
      )}
      onPointerDown={event => {
        playSound('click');
        onPointerDown?.(event);
      }}
      {...props}
    >
      {icon}
      {badge !== undefined && badge > 0 ? (
        <span className="absolute -right-2 -top-2 min-w-5 rounded-[var(--radius)] bg-danger px-1 font-pixel text-small text-text text-outline">
          {badge > 99 ? '99+' : badge}
        </span>
      ) : null}
    </button>
  );
}
