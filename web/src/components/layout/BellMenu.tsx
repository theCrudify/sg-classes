'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { Bell } from 'lucide-react';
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
        className="relative grid size-8 place-items-center rounded-[var(--radius-control)] border border-cloud bg-white text-navy shadow-2xs transition-colors hover:border-navy/30 hover:bg-canvas"
      >
        <Bell className="size-4" aria-hidden />
        {unread > 0 && (
          <span className="num absolute -top-1.5 -right-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[10px] font-bold text-navy ring-2 ring-white">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-[var(--radius-card)] border border-cloud bg-white shadow-[var(--shadow-pop)]">
          {items.length === 0 ? (
            <p className="p-4 text-xs text-muted">{t('empty')}</p>
          ) : (
            <ul className="max-h-96 divide-y divide-cloud overflow-y-auto">
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => start(() => markReadAction(n.id))}
                    className={cn(
                      'block w-full px-4 py-3 text-left text-xs leading-relaxed transition-colors hover:bg-canvas/60',
                      n.unread
                        ? 'border-l-[3px] border-gold bg-gold-soft/50'
                        : 'border-l-[3px] border-transparent',
                    )}
                  >
                    <span className="block text-navy">{n.text}</span>
                    <span className="mt-1 block text-[11px] text-muted">{n.when}</span>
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
