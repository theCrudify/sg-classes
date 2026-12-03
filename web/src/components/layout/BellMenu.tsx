'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '@/components/ui/cn';
import { markReadAction } from '@/features/notifications/notifications.actions';

export function BellMenu({
  items,
  unread,
}: {
  items: { id: string; unread: boolean; text: string; when: string }[];
  unread: number;
}) {
  const t = useTranslations('notifications');
  const [open, setOpen] = useState(false);
  const [, start] = useTransition();
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={t('label', { count: unread })}
        className="relative grid size-9 place-items-center rounded-full border border-cloud bg-surface text-navy shadow-xs transition-colors hover:border-navy/30"
      >
        <svg
          aria-hidden
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {unread > 0 && (
          <span className="num absolute -right-2 -top-2 rounded-full bg-gold px-1.5 text-xs font-semibold text-navy">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-[var(--radius-card)] border border-cloud bg-surface shadow-[var(--shadow-pop)]">
          {items.length === 0 ? (
            <p className="p-4 text-sm text-muted">{t('empty')}</p>
          ) : (
            <ul className="max-h-96 divide-y divide-cloud overflow-y-auto">
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => start(() => markReadAction(n.id))}
                    className={cn(
                      'block w-full px-4 py-3 text-left text-sm',
                      n.unread ? 'border-l-4 border-gold bg-gold-soft' : 'border-l-4 border-transparent',
                    )}
                  >
                    {n.text}
                    <span className="mt-1 block text-xs text-muted">{n.when}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
