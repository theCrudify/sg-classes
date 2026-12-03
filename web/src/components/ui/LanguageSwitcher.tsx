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
      className="inline-flex h-8 items-center rounded-[var(--radius-control)] border border-cloud bg-canvas p-0.5 text-xs"
    >
      {(['en', 'id'] as const).map((l) => (
        <button
          key={l}
          type="button"
          disabled={pending}
          aria-pressed={locale === l}
          onClick={() => start(() => setLocaleAction(l))}
          className={cn(
            'h-full rounded-[4px] px-2.5 font-semibold transition-colors',
            locale === l ? 'bg-white text-navy shadow-2xs' : 'text-muted hover:text-navy',
          )}
        >
          {l === 'en' ? 'EN' : 'ID'}
        </button>
      ))}
    </div>
  );
}
