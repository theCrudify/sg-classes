'use client';

import { useTranslations } from 'next-intl';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { adjustHoursAction } from '@/features/refunds/refunds.actions';

/**
 * D10: a signed hour adjustment with a reason; the student sees it in their ledger.
 * One lesson at most (the API refuses more), and never below the hours left.
 */
export function AdjustButton({
  enrollmentId,
  className,
  maxHours,
  hoursLeft,
}: {
  enrollmentId: string;
  className: string;
  maxHours: number;
  hoursLeft: number;
}) {
  const min = -Math.min(maxHours, hoursLeft);
  const t = useTranslations('admin.adjust');
  return (
    <ConfirmDialog
      trigger={t('adjust')}
      title={t('title', { className })}
      message={t('message')}
      confirmLabel={t('confirm')}
      done={t('done')}
      action={adjustHoursAction}
      hidden={{ enrollmentId }}
      triggerVariant="ghost"
    >
      <Field
        id={`ah-${enrollmentId}`}
        label={t('hours')}
        hint={t('range', { min: String(min).replace('-', '−'), max: maxHours })}
      >
        <Input
          id={`ah-${enrollmentId}`}
          name="hours"
          type="number"
          step={0.25}
          min={min}
          max={maxHours}
          required
        />
      </Field>
      <Field id={`ar-${enrollmentId}`} label={t('reason')}>
        <Textarea id={`ar-${enrollmentId}`} name="reason" required />
      </Field>
    </ConfirmDialog>
  );
}
