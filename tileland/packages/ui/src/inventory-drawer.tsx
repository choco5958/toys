import type { ReactNode } from 'react';

import { cn } from './lib/utils';

export interface InventoryDrawerProps {
  tabs: ReactNode;
  search: ReactNode;
  grid: ReactNode;
  actions: ReactNode;
  className?: string;
}

export function InventoryDrawer({ tabs, search, grid, actions, className }: InventoryDrawerProps) {
  return (
    <div data-component="InventoryDrawer" className={cn('flex w-full gap-2', className)}>
      <div className="flex w-16 shrink-0 flex-col gap-2" data-part="tabs">
        {tabs}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 rounded-[var(--radius)] border-[3px] border-solid border-border bg-panel p-3">
        {search}
        <div className="min-h-0 flex-1 overflow-y-auto pr-1" data-part="grid">
          {grid}
        </div>
      </div>
      <div className="flex w-40 shrink-0 flex-col gap-3 rounded-[var(--radius)] border-[3px] border-solid border-border bg-panel p-3" data-part="actions">
        {actions}
      </div>
    </div>
  );
}
