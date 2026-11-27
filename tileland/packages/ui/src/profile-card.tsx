import type { ReactNode } from 'react';

import { cn } from './lib/utils';
import { Panel } from './panel';

export interface ProfileCardProps {
  face: ReactNode;
  name: string;
  gems: number;
  gemIcon: ReactNode;
  className?: string;
}

export function ProfileCard({ face, name, gems, gemIcon, className }: ProfileCardProps) {
  return (
    <Panel data-component="ProfileCard" className={cn('flex items-center gap-3 px-3 py-2', className)}>
      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-[var(--radius)] bg-panel-raised" data-part="face">
        {face}
      </div>
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-button text-text text-drop" data-part="name">
          {name}
        </span>
        <span className="flex items-center gap-2 font-pixel text-body text-gem" data-part="gems">
          {gemIcon}
          {gems.toLocaleString('en-US')}
        </span>
      </div>
    </Panel>
  );
}
