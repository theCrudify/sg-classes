'use client';

import { useTranslations } from 'next-intl';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { createRefundAction } from '@/features/refunds/refunds.actions';

/** I1: refund unused hours as a credit note at the latest package's rate. */
export function RefundButton({
  enrollmentId,
  className,
  hoursLeft,
}: {
  enrollmentId: string;
  className: string;
  hoursLeft: number;
}) {
  const t = useTranslations('admin.refunds');
  return (
    <ConfirmDialog
      trigger={t('refund')}
      title={t('refundTitle', { className })}
      message={t('refundMessage', { hours: hoursLeft })}
      confirmLabel={t('issue')}
      done={t('issued')}
      action={createRefundAction}
      hidden={{ enrollmentId }}
      variant="destructive"
      triggerVariant="ghost"
    >
      <Field id={`rh-${enrollmentId}`} label={t('hours')} hint={t('hoursRange', { max: hoursLeft })}>
        <Input
          id={`rh-${enrollmentId}`}
          name="hours"
          type="number"
          min={0.25}
          step={0.25}
          max={hoursLeft}
          required
        />
      </Field>
      <Field id={`rr-${enrollmentId}`} label={t('reason')}>
        <Textarea id={`rr-${enrollmentId}`} name="reason" required />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="asCredit" className="h-4 w-4 accent-navy" />
        {t('asCredit')}
      </label>
    </ConfirmDialog>
  );
}
