'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { Languages } from 'lucide-react';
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
      className="inline-flex items-center gap-1 rounded-full border border-cloud bg-surface p-1 text-xs shadow-xs"
    >
      <Languages aria-hidden className="ml-1.5 size-3.5 text-muted" />
      {(['en', 'id'] as const).map((l) => (
        <button
          key={l}
          type="button"
          disabled={pending}
          aria-pressed={locale === l}
          onClick={() => start(() => setLocaleAction(l))}
          className={cn(
            'rounded-full px-2.5 py-1 font-semibold transition-colors',
            locale === l ? 'bg-navy text-white' : 'text-muted hover:text-navy',
          )}
        >
          {l === 'en' ? 'EN' : 'ID'}
        </button>
      ))}
    </div>
  );
}
