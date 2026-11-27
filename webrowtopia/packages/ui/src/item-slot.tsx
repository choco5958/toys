import type { ButtonHTMLAttributes, ReactNode } from 'react';

import { cn } from './lib/utils';

export interface ItemSlotProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: ReactNode;
  count?: number;
  selected?: boolean;
}

function SelectionCorners() {
  const corner = 'absolute h-4 w-4 border-primary border-solid';
  return (
    <span data-part="selected-corners" className="pointer-events-none absolute -inset-1">
      <span className={cn(corner, 'left-0 top-0 border-l-4 border-t-4')} />
      <span className={cn(corner, 'right-0 top-0 border-r-4 border-t-4')} />
      <span className={cn(corner, 'bottom-0 left-0 border-b-4 border-l-4')} />
      <span className={cn(corner, 'bottom-0 right-0 border-b-4 border-r-4')} />
    </span>
  );
}

export function ItemSlot({ icon, count, selected, className, ...props }: ItemSlotProps) {
  return (
    <button
      type="button"
      data-component="ItemSlot"
      data-selected={selected ? 'true' : 'false'}
      className={cn(
        'relative flex h-[var(--slot-size)] w-[var(--slot-size)] shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius)] border-2 border-solid border-border-dim bg-panel-raised hover:border-text-dim',
        className
      )}
      {...props}
    >
      {icon}
      {count !== undefined ? (
        <span data-part="count" className="absolute bottom-0.5 right-1 font-pixel text-small leading-none text-text text-outline">
          {count}
        </span>
      ) : null}
      {selected ? <SelectionCorners /> : null}
    </button>
  );
}
