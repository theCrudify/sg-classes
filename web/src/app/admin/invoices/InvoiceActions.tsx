'use client';

import { useTranslations } from 'next-intl';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { markPaidAction, revertAction, voidAction } from '@/features/invoices/invoices.actions';
import { formatRupiah } from '@/lib/format/money';

/** Money actions confirm with the consequence in numbers (C6). */
export function InvoiceActions({
  id,
  number,
  amount,
  hours,
  status,
  claimRef,
}: {
  id: string;
  number: string;
  amount: number;
  hours: number;
  status: string;
  claimRef: string | null;
}) {
  const t = useTranslations('admin.invoices');
  const values = { number, amount: formatRupiah(amount), hours };
  if (status === 'unpaid') {
    return (
      <div className="flex flex-wrap gap-2">
        <ConfirmDialog
          trigger={t('markPaid')}
          title={t('markPaidTitle')}
          message={t('markPaidMessage', values)}
          confirmLabel={t('markPaid')}
          done={t('markedPaid')}
          action={markPaidAction}
          hidden={{ id }}
          variant="primary"
        >
          <Field id={`m-${id}`} label={t('method')}>
            <Select id={`m-${id}`} name="method" defaultValue="bank_transfer">
              <option value="bank_transfer">{t('methods.bank_transfer')}</option>
              <option value="cash">{t('methods.cash')}</option>
              <option value="other">{t('methods.other')}</option>
            </Select>
          </Field>
          <Field id={`r-${id}`} label={t('reference')}>
            <Input id={`r-${id}`} name="reference" defaultValue={claimRef ?? ''} required />
          </Field>
        </ConfirmDialog>
        <ConfirmDialog
          trigger={t('void')}
          title={t('voidTitle')}
          message={t('voidMessage', values)}
          confirmLabel={t('void')}
          done={t('voided')}
          action={voidAction}
          hidden={{ id }}
          variant="destructive"
          triggerVariant="ghost"
        >
          <Field id={`v-${id}`} label={t('reason')}>
            <Textarea id={`v-${id}`} name="reason" required />
          </Field>
        </ConfirmDialog>
      </div>
    );
  }
  if (status === 'paid') {
    return (
      <ConfirmDialog
        trigger={t('revert')}
        title={t('revertTitle')}
        message={t('revertMessage', values)}
        confirmLabel={t('revert')}
        done={t('reverted')}
        action={revertAction}
        hidden={{ id }}
        variant="destructive"
        triggerVariant="ghost"
      >
        <Field id={`rv-${id}`} label={t('reason')}>
          <Textarea id={`rv-${id}`} name="reason" required />
        </Field>
      </ConfirmDialog>
    );
  }
  return null;
}
