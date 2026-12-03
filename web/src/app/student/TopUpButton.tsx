'use client';

import { useTranslations } from 'next-intl';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Field, Select } from '@/components/ui/Field';
import { topUpAction } from '@/features/enrollments/enrollments.actions';
import { formatRupiah } from '@/lib/format/money';

/** I1 package picker on top-up. */
export function TopUpButton({
  enrollmentId,
  packages,
}: {
  enrollmentId: string;
  packages: { id: string; hours: number; price: number }[];
}) {
  const t = useTranslations('student.home');
  return (
    <ConfirmDialog
      trigger={t('topUp')}
      title={t('topUpTitle')}
      message={t('topUpMessage')}
      confirmLabel={t('topUpConfirm')}
      done={t('topUpDone')}
      action={topUpAction}
      hidden={{ enrollmentId }}
      triggerVariant="ghost"
    >
      <Field id={`tu-${enrollmentId}`} label={t('choosePackage')}>
        <Select id={`tu-${enrollmentId}`} name="packageId" defaultValue={packages[0]?.id}>
          {packages.map((p) => (
            <option key={p.id} value={p.id}>
              {t('packageOption', { hours: p.hours, price: formatRupiah(p.price) })}
            </option>
          ))}
        </Select>
      </Field>
    </ConfirmDialog>
  );
}
