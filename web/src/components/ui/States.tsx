import type { ReactNode } from 'react';
import { cn } from './cn';

/** Every list names the next action when empty (C6). */
export function EmptyState({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[var(--radius-card)] border border-dashed border-cloud bg-white px-6 py-10 text-center">
      <p className="text-sm text-muted">{title}</p>
      {action}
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
      className={cn('animate-pulse rounded-[var(--radius-card)] bg-cloud', className ?? 'h-24 w-full')}
    />
  );
}

export function PageHeader({
  title,
  action,
  filters,
}: {
  title: string;
  action?: ReactNode;
  filters?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {action}
      </div>
      {filters}
    </header>
  );
}

export function Stat({ label, value, href }: { label: string; value: ReactNode; href?: string }) {
  const body = (
    <>
      <span className="text-xs font-medium uppercase tracking-wide text-muted">{label}</span>
      <span className="num text-2xl font-semibold">{value}</span>
    </>
  );
  const cls = 'flex flex-col gap-1 rounded-[var(--radius-card)] border border-cloud bg-white p-4';
  return href ? (
    <a href={href} className={cn(cls, 'hover:border-gold')}>
      {body}
    </a>
  ) : (
    <div className={cls}>{body}</div>
  );
}
