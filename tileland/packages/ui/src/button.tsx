import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes, PointerEvent } from 'react';

import { useUiSound } from './lib/ui-sound';
import { cn } from './lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-[var(--radius)] font-ui text-text text-drop cursor-pointer select-none transition-[transform,box-shadow] duration-[120ms] ease-out active:translate-y-1 active:shadow-none disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0 outline-none focus-visible:ring-2 focus-visible:ring-text',
  {
    variants: {
      variant: {
        primary: 'bg-primary shadow-[0_4px_0_0_var(--color-primary-shade)]',
        secondary: 'bg-secondary shadow-[0_4px_0_0_var(--color-secondary-shade)]',
        danger: 'bg-danger shadow-[0_4px_0_0_var(--color-danger-shade)]',
      },
      size: {
        large: 'h-16 px-8 text-button-large',
        medium: 'h-12 px-6 text-button',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'medium' },
  }
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, onPointerDown, type, ...props }: ButtonProps) {
  const playSound = useUiSound();
  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (!props.disabled) playSound('click');
    onPointerDown?.(event);
  };
  return (
    <button
      type={type ?? 'button'}
      data-variant={variant ?? 'secondary'}
      className={cn(buttonVariants({ variant, size }), className)}
      onPointerDown={handlePointerDown}
      {...props}
    />
  );
}
