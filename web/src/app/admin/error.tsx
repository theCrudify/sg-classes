'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/States';

export default function Error({ reset }: { reset: () => void }) {
  const t = useTranslations('common');
  return (
    <ErrorState
      title={t('loadFailed')}
      retry={
        <Button size="sm" variant="ghost" onClick={reset}>
          {t('retry')}
        </Button>
      }
    />
  );
}
