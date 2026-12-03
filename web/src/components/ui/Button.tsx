import type { ButtonHTMLAttributes } from 'react';
import { cn } from './cn';

export type ButtonVariant = 'primary' | 'accent' | 'ghost' | 'destructive';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-navy text-white hover:bg-navy-strong',
  // Gold is a background with navy text, never gold text on a light surface (contrast).
  accent: 'bg-gold text-navy hover:brightness-95',
  ghost: 'bg-transparent text-navy border border-cloud hover:bg-white',
  destructive: 'bg-danger-strong text-white hover:brightness-95',
};

export function buttonClass(variant: ButtonVariant = 'primary', size: 'sm' | 'md' = 'md') {
  return cn(
    'inline-flex items-center justify-center gap-2 rounded-[var(--radius-card)] font-medium transition disabled:cursor-not-allowed disabled:opacity-50',
    size === 'sm' ? 'h-8 px-3 text-sm' : 'h-10 px-4 text-sm',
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
