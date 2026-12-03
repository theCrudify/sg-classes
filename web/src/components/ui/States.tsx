import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';
import { cn } from './cn';

/** Every list names the next action when empty (C6). */
export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[var(--radius-card)] border border-dashed border-cloud bg-white px-6 py-10 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-gold-soft text-navy [&_svg]:size-5">
        {icon ?? <Inbox />}
      </span>
      <p className="max-w-sm text-sm font-medium">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

export function ErrorState({ title, retry }: { title: string; retry?: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-[var(--radius-card)] border-l-4 border-danger bg-danger-soft px-4 py-3"
    >
      <p className="text-sm">{title}</p>
      {retry}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('animate-pulse rounded-[var(--radius-card)] bg-cloud/70', className ?? 'h-24 w-full')}
    />
  );
}

export function PageHeader({
  title,
  action,
  filters,
  description,
  eyebrow,
}: {
  title: string;
  action?: ReactNode;
  filters?: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
}) {
  return (
    <header className="mb-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && (
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">{eyebrow}</p>
          )}
          <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">{title}</h1>
          {description && <p className="mt-1.5 max-w-2xl text-sm text-muted">{description}</p>}
        </div>
        {action}
      </div>
      {filters}
    </header>
  );
}

export function Stat({
  label,
  value,
  href,
  icon,
  hint,
  emphasis,
}: {
  label: string;
  value: ReactNode;
  href?: string;
  icon?: ReactNode;
  hint?: ReactNode;
  emphasis?: boolean;
}) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-3">
        <span
          className={cn(
            'text-xs font-semibold uppercase tracking-wider',
            emphasis ? 'text-white/70' : 'text-muted',
          )}
        >
          {label}
        </span>
        {icon && (
          <span
            className={cn(
              'grid size-8 place-items-center rounded-[var(--radius-card)] [&_svg]:size-4',
              emphasis ? 'bg-white/10 text-gold' : 'bg-gold-soft text-navy',
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <span className="num mt-2 block text-[26px] font-semibold leading-none tracking-tight">{value}</span>
      {hint && (
        <span className={cn('mt-2 block text-xs', emphasis ? 'text-white/70' : 'text-muted')}>{hint}</span>
      )}
    </>
  );
  const cls = cn(
    'block rounded-[var(--radius-card)] border px-4 py-3.5 shadow-[var(--shadow-card)] transition-all',
    emphasis ? 'border-navy bg-navy text-white' : 'border-cloud/80 bg-white',
    href && 'hover:-translate-y-0.5 hover:border-gold',
  );
  return href ? (
    <a href={href} className={cls}>
      {body}
    </a>
  ) : (
    <div className={cls}>{body}</div>
  );
}
