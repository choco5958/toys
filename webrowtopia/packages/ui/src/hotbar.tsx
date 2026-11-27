import type { CSSProperties, ReactNode } from 'react';

import { cn } from './lib/utils';

export interface HotbarProps {
  children: ReactNode;
  onHandleClick: () => void;
  handleLabel?: string;
  className?: string;
  style?: CSSProperties;
}

export function Hotbar({ children, onHandleClick, handleLabel = '인벤토리', className, style }: HotbarProps) {
  return (
    <div data-component="Hotbar" className={cn('flex flex-col items-center', className)} style={style}>
      <button
        type="button"
        aria-label={handleLabel}
        data-part="handle"
        onClick={onHandleClick}
        className="flex h-6 w-14 cursor-pointer flex-col items-center justify-center gap-1 rounded-t-[var(--radius)] border-[3px] border-b-0 border-solid border-border bg-panel"
      >
        <span className="h-0.5 w-6 bg-text" />
        <span className="h-0.5 w-6 bg-text" />
      </button>
      <div className="flex gap-2 rounded-[var(--radius)] border-[3px] border-solid border-border bg-panel p-2">{children}</div>
    </div>
  );
}
