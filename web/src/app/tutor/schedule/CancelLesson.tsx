'use client';

import { useTranslations } from 'next-intl';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Field, Textarea } from '@/components/ui/Field';
import type { ActionResult } from '@/lib/api/errors';

export function CancelLesson({
  id,
  when,
  action,
}: {
  id: string;
  when: string;
  action: (prev: ActionResult | null, form: FormData) => Promise<ActionResult>;
}) {
  const t = useTranslations('tutor.schedule');
  return (
    <ConfirmDialog
      trigger={t('cancel')}
      title={t('cancelTitle')}
      message={t('cancelMessage', { when })}
      confirmLabel={t('cancel')}
      done={t('cancelled')}
      action={action}
      hidden={{ id }}
      variant="destructive"
      triggerVariant="ghost"
    >
      <Field id={`reason-${id}`} label={t('reason')}>
        <Textarea id={`reason-${id}`} name="reason" required />
      </Field>
    </ConfirmDialog>
  );
}
