import type { ReactNode } from 'react';

import { cn } from './lib/utils';

export function MenuList({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div data-component="MenuList" className={cn('flex flex-col items-stretch gap-3', className)}>
      {children}
    </div>
  );
}
