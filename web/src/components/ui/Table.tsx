import type { HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import { cn } from './cn';

export function Table({
  children,
  caption,
  flush,
}: {
  children: ReactNode;
  caption?: string;
  flush?: boolean;
}) {
  return (
    <div
      className={cn(
        'overflow-x-auto bg-white',
        !flush && 'rounded-[var(--radius-card)] border border-cloud shadow-[var(--shadow-card)]',
      )}
    >
      <table className="w-full border-collapse text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        {children}
      </table>
    </div>
  );
}

export function Th({
  className,
  numeric,
  ...props
}: ThHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return (
    <th
      scope="col"
      className={cn(
        'border-b border-cloud bg-canvas/65 px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-muted first:pl-5 last:pr-5',
        numeric && 'text-right',
        className,
      )}
      {...props}
    />
  );
}

export function Td({
  className,
  numeric,
  ...props
}: TdHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return (
    <td
      className={cn(
        'border-b border-cloud/75 px-4 py-3 align-middle text-navy first:pl-5 last:pr-5',
        numeric && 'num text-right',
        className,
      )}
      {...props}
    />
  );
}

export function Tr(props: HTMLAttributes<HTMLTableRowElement>) {
  return <tr className="transition-colors hover:bg-canvas/45 last:[&>td]:border-b-0" {...props} />;
}
