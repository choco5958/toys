import { useEffect, useRef, type ReactNode } from 'react';

import { cn } from './lib/utils';

export type LogLineKind = 'system' | 'chat' | 'error';

export interface LogLine {
  id: number;
  kind: LogLineKind;
  name?: string;
  text: string;
}

export interface LogConsoleProps {
  lines: LogLine[];
  className?: string;
  footer?: ReactNode;
  systemLabel?: string;
}

export function LogConsole({ lines, className, footer, systemLabel = '[시스템]' }: LogConsoleProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [lines]);

  return (
    <div
      data-component="LogConsole"
      className={cn('flex flex-col rounded-[var(--radius)] border-[3px] border-solid border-border bg-panel text-body', className)}
    >
      <div ref={scrollRef} className="flex flex-1 flex-col overflow-y-auto px-4 py-3">
        <div className="mt-auto flex flex-col gap-1">
          {lines.map(line => (
            <p key={line.id} data-kind={line.kind} className={cn('break-words', line.kind === 'error' ? 'text-danger' : 'text-text')}>
              {line.kind === 'system' ? <span data-part="system-label" className="mr-2 text-accent">{systemLabel}</span> : null}
              {line.kind === 'error' ? <span data-part="error-label" className="mr-2 text-danger">{systemLabel}</span> : null}
              {line.kind === 'chat' && line.name ? <span data-part="player-name" className="mr-2 text-primary">{line.name}</span> : null}
              {line.text}
            </p>
          ))}
        </div>
      </div>
      {footer}
    </div>
  );
}
