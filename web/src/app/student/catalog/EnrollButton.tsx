'use client';

import { useTranslations } from 'next-intl';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { enrollAction } from '@/features/enrollments/enrollments.actions';

/** Enroll confirms the invoice amount first (C5). */
export function EnrollButton({ classId, message }: { classId: string; message: string }) {
  const t = useTranslations('student.catalog');
  return (
    <ConfirmDialog
      trigger={t('enroll')}
      title={t('confirmTitle')}
      message={message}
      confirmLabel={t('confirm')}
      done={t('done')}
      action={enrollAction}
      hidden={{ classId }}
      triggerVariant="accent"
    />
  );
}
