'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Field, Input } from '@/components/ui/Field';
import { FormError, SubmitButton } from '@/components/ui/FormBits';
import { generatePayoutsAction, markPayoutPaidAction } from '@/features/payouts/payouts.actions';

export function GenerateForm({ month }: { month: string }) {
  const t = useTranslations('admin.payouts');
  const [state, action] = useActionState(generatePayoutsAction, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <Field id="month" label={t('month')}>
        <Input id="month" name="month" type="month" defaultValue={month} className="w-44" />
      </Field>
      <SubmitButton>{t('generate')}</SubmitButton>
      {state && !state.ok && <FormError error={state.error} />}
    </form>
  );
}

export function MarkPaid({ id, name, net }: { id: string; name: string; net: string }) {
  const t = useTranslations('admin.payouts');
  return (
    <ConfirmDialog
      trigger={t('markPaid')}
      title={t('markPaidTitle')}
      message={t('markPaidMessage', { name, net })}
      confirmLabel={t('markPaid')}
      done={t('paidDone')}
      action={markPayoutPaidAction}
      hidden={{ id }}
    >
      <Field id={`pref-${id}`} label={t('reference')}>
        <Input id={`pref-${id}`} name="reference" required />
      </Field>
    </ConfirmDialog>
  );
}
