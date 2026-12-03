'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { setLocaleAction } from '@/features/me/me.actions';
import { cn } from './cn';

/** Sets the NEXT_LOCALE cookie and, when signed in, PATCH /me so the choice follows the user (C8). */
export function LanguageSwitcher() {
  const locale = useLocale();
  const t = useTranslations('common');
  const [pending, start] = useTransition();
  return (
    <div
      role="group"
      aria-label={t('language')}
      className="inline-flex overflow-hidden rounded-[var(--radius-card)] border border-cloud bg-white text-xs"
    >
      {(['en', 'id'] as const).map((l) => (
        <button
          key={l}
          type="button"
          disabled={pending}
          aria-pressed={locale === l}
          onClick={() => start(() => setLocaleAction(l))}
          className={cn(
            'px-3 py-1.5 font-medium',
            locale === l ? 'bg-gold text-navy' : 'text-navy hover:bg-surface',
          )}
        >
          {l === 'en' ? 'EN' : 'ID'}
        </button>
      ))}
    </div>
  );
}
