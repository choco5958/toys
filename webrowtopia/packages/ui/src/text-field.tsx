import { forwardRef, type InputHTMLAttributes } from 'react';

import { cn } from './lib/utils';

export const TextField = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function TextField(
  { className, ...props },
  ref
) {
  return (
    <input
      ref={ref}
      data-component="TextField"
      className={cn(
        'h-12 w-full rounded-[var(--radius)] border-[3px] border-solid border-border-dim bg-panel-raised px-4 font-ui text-body text-text outline-none placeholder:text-text-dim focus:border-primary',
        className
      )}
      {...props}
    />
  );
});
