import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from './cn';

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-[var(--radius-card)] border border-cloud/80 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6',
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
    <div className="mb-5 flex items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        {icon && (
          <span className="mt-0.5 grid size-8 place-items-center rounded-[var(--radius-card)] bg-gold-soft text-navy [&_svg]:size-4">
            {icon}
          </span>
        )}
        <div>
          <h2 className="text-base font-semibold leading-tight">{children}</h2>
          {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        </div>
      </div>
      {action}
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
        'flex items-start gap-3 rounded-[var(--radius-card)] border-l-4 px-4 py-3 text-sm leading-relaxed',
        tone === 'accent' ? 'border-gold bg-gold-soft' : 'border-danger bg-danger-soft',
      )}
    >
      {icon && <span className="mt-0.5 shrink-0 [&_svg]:size-4">{icon}</span>}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
