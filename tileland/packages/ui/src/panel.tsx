import type { HTMLAttributes } from 'react';

import { cn } from './lib/utils';

export function Panel({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-component="Panel"
      className={cn('rounded-[var(--radius)] border-[3px] border-solid border-border bg-panel text-text', className)}
      {...props}
    />
  );
}
