'use client';

import { useTranslations } from 'next-intl';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Field, Input } from '@/components/ui/Field';
import { markRefundPaidAction } from '@/features/refunds/refunds.actions';

export function RefundPaid({ id, number, amount }: { id: string; number: string; amount: string }) {
  const t = useTranslations('admin.refunds');
  return (
    <ConfirmDialog
      trigger={t('markPaid')}
      title={t('markPaidTitle')}
      message={t('markPaidMessage', { number, amount })}
      confirmLabel={t('markPaid')}
      done={t('paidDone')}
      action={markRefundPaidAction}
      hidden={{ id }}
    >
      <Field id={`ref-${id}`} label={t('reference')}>
        <Input id={`ref-${id}`} name="reference" required />
      </Field>
    </ConfirmDialog>
  );
}
