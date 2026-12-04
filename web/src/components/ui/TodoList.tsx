import Link from 'next/link';
import type { ReactNode } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { buttonClass } from './Button';
import { Card, CardTitle } from './Card';
import { cn } from './cn';

export type Todo = {
  key: string;
  text: ReactNode;
  hint?: ReactNode;
  href: string;
  action: string;
  urgent?: boolean;
};

/** What the user should do next, first thing on a home page; "all done" when nothing is waiting. */
export function TodoList({ title, done, items }: { title: string; done: string; items: Todo[] }) {
  return (
    <Card className="mb-6">
      <CardTitle>{title}</CardTitle>
      {items.length === 0 ? (
        <div className="flex items-center gap-2 rounded-[var(--radius-control)] bg-success-soft px-3 py-2.5 text-sm font-medium text-success-strong ring-1 ring-inset ring-success/25">
          <CheckCircle2 className="size-4 shrink-0" />
          {done}
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-cloud">
          {items.map((i) => (
            <li key={i.key} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="flex min-w-0 items-start gap-2.5">
                <span
                  aria-hidden
                  className={cn('mt-1.5 size-2 shrink-0 rounded-full', i.urgent ? 'bg-danger' : 'bg-gold')}
                />
                <div className="min-w-0 text-sm">
                  <p className="font-semibold text-navy">{i.text}</p>
                  {i.hint && <p className="mt-0.5 text-xs text-muted">{i.hint}</p>}
                </div>
              </div>
              <Link
                href={i.href}
                className={cn(buttonClass(i.urgent ? 'accent' : 'ghost', 'sm'), 'shrink-0')}
              >
                {i.action}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
