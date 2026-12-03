import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowUpRight, Inbox } from 'lucide-react';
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
    <div className="flex flex-col items-center gap-2.5 rounded-[var(--radius-card)] border border-dashed border-cloud bg-canvas/45 px-6 py-10 text-center">
      <span className="grid size-10 place-items-center rounded-[var(--radius-control)] border border-cloud bg-white text-muted shadow-2xs [&_svg]:size-4">
        {icon ?? <Inbox />}
      </span>
      <p className="mt-0.5 max-w-sm text-sm font-semibold text-navy">{title}</p>
      {description && <p className="max-w-sm text-xs leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ title, retry }: { title: string; retry?: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-[var(--radius-control)] border-l-[3px] border-danger bg-danger-soft/80 px-4 py-3 ring-1 ring-inset ring-danger/20"
    >
      <p className="text-sm text-navy">{title}</p>
      {retry}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('animate-pulse rounded-[var(--radius-card)] bg-canvas', className ?? 'h-24 w-full')}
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
    <header className="mb-6 flex flex-col gap-4 border-b border-cloud/80 pb-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && (
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{eyebrow}</p>
          )}
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-navy sm:text-[26px]">{title}</h1>
          {description && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">{description}</p>}
        </div>
        {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
      </div>
      {filters && <div className="flex flex-wrap items-center gap-2">{filters}</div>}
    </header>
  );
}

/** Unified hairline-separated ledger strip for 2–4 related metrics. */
export function StatStrip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'grid overflow-hidden rounded-[var(--radius-card)] border border-cloud bg-white shadow-[var(--shadow-card)] divide-y divide-cloud sm:grid-flow-col sm:auto-cols-fr sm:divide-x sm:divide-y-0 [&>*]:rounded-none [&>*]:border-0 [&>*]:shadow-none',
        className,
      )}
    >
      {children}
    </div>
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
  void icon;
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted">{label}</span>
        {href && (
          <ArrowUpRight
            aria-hidden
            className="size-3.5 shrink-0 text-muted/70 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-navy"
          />
        )}
      </div>
      <span className="num mt-2 block text-2xl font-semibold leading-none tracking-[-0.02em] text-navy">
        {value}
      </span>
      {hint && <span className="mt-2 block text-xs leading-snug text-muted">{hint}</span>}
    </>
  );
  const cls = cn(
    'group relative block rounded-[var(--radius-card)] border border-cloud bg-white px-5 py-4 shadow-[var(--shadow-card)] transition-colors',
    emphasis && 'before:absolute before:inset-x-0 before:top-0 before:h-[3px] before:bg-gold',
    href && 'hover:bg-canvas/55',
  );
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
