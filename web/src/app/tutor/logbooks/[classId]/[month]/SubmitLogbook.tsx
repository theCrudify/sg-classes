'use client';

import { useTranslations } from 'next-intl';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { submitLogbookAction } from '@/features/logbooks/logbooks.actions';

export function SubmitLogbook({ id, count }: { id: string; count: number }) {
  const t = useTranslations('tutor.logbook');
  return (
    <ConfirmDialog
      trigger={t('submit')}
      title={t('submitTitle')}
      message={t('submitMessage', { count })}
      confirmLabel={t('submit')}
      done={t('submitted')}
      action={submitLogbookAction}
      hidden={{ id }}
      triggerVariant="accent"
      variant="primary"
    />
  );
}
