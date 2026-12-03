import type { ButtonHTMLAttributes } from 'react';
import { cn } from './cn';

export type ButtonVariant = 'primary' | 'accent' | 'ghost' | 'destructive';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-navy text-white shadow-sm hover:bg-navy-strong',
  // Gold is a background with navy text, never gold text on a light surface (contrast).
  accent: 'bg-gold text-navy shadow-sm hover:brightness-[0.97]',
  ghost: 'bg-surface text-navy border border-cloud hover:border-navy/30 hover:bg-white',
  destructive: 'bg-danger-strong text-white shadow-sm hover:brightness-95',
};

export function buttonClass(variant: ButtonVariant = 'primary', size: 'sm' | 'md' = 'md') {
  return cn(
    'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-card)] font-semibold transition-all active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
    size === 'sm' ? 'h-8 px-3 text-xs' : 'h-10 px-4 text-sm',
    variants[variant],
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: 'sm' | 'md' }) {
  return <button type={type} className={cn(buttonClass(variant, size), className)} {...props} />;
}
