import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from './cn';

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-[var(--radius-card)] border border-cloud bg-white p-5 shadow-[var(--shadow-card)]',
        className,
      )}
      {...props}
    />
  );
}

export function CardTitle({
  children,
  action,
  icon,
  description,
}: {
  children: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
  description?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          {icon && <span className="shrink-0 text-muted [&_svg]:size-4">{icon}</span>}
          <h2 className="text-[15px] font-semibold tracking-tight text-navy">{children}</h2>
        </div>
        {description && <p className="mt-1 text-xs leading-relaxed text-muted">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** The brief's own callout pattern: light surface with a gold left border. */
export function Callout({
  children,
  tone = 'accent',
  icon,
}: {
  children: ReactNode;
  tone?: 'accent' | 'danger';
  icon?: ReactNode;
}) {
  return (
    <div
      role="note"
      className={cn(
        'flex items-start gap-3 rounded-[var(--radius-control)] border-l-[3px] px-4 py-3 text-sm leading-relaxed ring-1 ring-inset',
        tone === 'accent'
          ? 'border-gold bg-gold-soft/80 text-navy ring-gold/30'
          : 'border-danger bg-danger-soft/80 text-navy ring-danger/20',
      )}
    >
      {icon && (
        <span
          className={cn(
            'mt-0.5 shrink-0 [&_svg]:size-4',
            tone === 'accent' ? 'text-navy/70' : 'text-danger-strong',
          )}
        >
          {icon}
        </span>
      )}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
