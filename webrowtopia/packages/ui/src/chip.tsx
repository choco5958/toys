import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';

import { useUiSound } from './lib/ui-sound';
import { cn } from './lib/utils';

const chipVariants = cva(
  'inline-flex h-10 cursor-pointer items-center rounded-[var(--radius)] px-3 text-button text-text text-drop transition-[transform,box-shadow] duration-[120ms] ease-out active:translate-y-1 active:shadow-none',
  {
    variants: {
      tone: {
        primary: 'bg-primary shadow-[0_4px_0_0_var(--color-primary-shade)]',
        secondary: 'bg-secondary shadow-[0_4px_0_0_var(--color-secondary-shade)]',
      },
    },
    defaultVariants: { tone: 'secondary' },
  }
);

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof chipVariants> {}

export function Chip({ className, tone, onPointerDown, ...props }: ChipProps) {
  const playSound = useUiSound();
  return (
    <button
      type="button"
      data-component="Chip"
      data-tone={tone ?? 'secondary'}
      className={cn(chipVariants({ tone }), className)}
      onPointerDown={event => {
        playSound('click');
        onPointerDown?.(event);
      }}
      {...props}
    />
  );
}
