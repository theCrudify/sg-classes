'use client';

import { useTranslations } from 'next-intl';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Field, Textarea } from '@/components/ui/Field';
import { adminCancelAction, adminVoidAction } from '@/features/lessons/lessons.actions';

/** Cancel before start; void after end reverses every student's debit (D3). */
export function LessonActions({
  id,
  when,
  ended,
  students,
}: {
  id: string;
  when: string;
  ended: boolean;
  students: number;
}) {
  const t = useTranslations('admin.lessons');
  return ended ? (
    <ConfirmDialog
      trigger={t('void')}
      title={t('voidTitle')}
      message={t('voidMessage', { when, students })}
      confirmLabel={t('void')}
      done={t('voided')}
      action={adminVoidAction}
      hidden={{ id }}
      variant="destructive"
      triggerVariant="ghost"
    >
      <Field id={`void-${id}`} label={t('reason')}>
        <Textarea id={`void-${id}`} name="reason" required />
      </Field>
    </ConfirmDialog>
  ) : (
    <ConfirmDialog
      trigger={t('cancel')}
      title={t('cancelTitle')}
      message={t('cancelMessage', { when })}
      confirmLabel={t('cancel')}
      done={t('cancelled')}
      action={adminCancelAction}
      hidden={{ id }}
      variant="destructive"
      triggerVariant="ghost"
    >
      <Field id={`cancel-${id}`} label={t('reason')}>
        <Textarea id={`cancel-${id}`} name="reason" required />
      </Field>
    </ConfirmDialog>
  );
}
