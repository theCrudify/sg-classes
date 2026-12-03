import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from './cn';

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('rounded-[var(--radius-card)] border border-cloud bg-white p-4 sm:p-6', className)}
      {...props}
    />
  );
}

export function CardTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-4">
      <h2 className="text-base font-semibold">{children}</h2>
      {action}
    </div>
  );
}

/** The brief's own callout pattern: light surface with a gold left border. */
export function Callout({ children, tone = 'accent' }: { children: ReactNode; tone?: 'accent' | 'danger' }) {
  return (
    <div
      role="note"
      className={cn(
        'rounded-[var(--radius-card)] border-l-4 px-4 py-3 text-sm',
        tone === 'accent' ? 'border-gold bg-gold-soft' : 'border-danger bg-danger-soft',
      )}
    >
      {children}
    </div>
  );
}
