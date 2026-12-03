'use client';

import { useTranslations } from 'next-intl';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Field, Select } from '@/components/ui/Field';
import { enrollAction } from '@/features/enrollments/enrollments.actions';
import { formatRupiah } from '@/lib/format/money';

/** Enroll confirms the invoice amount first (C5); with several package sizes, the student picks one. */
export function EnrollButton({
  classId,
  message,
  packages,
}: {
  classId: string;
  message: string;
  packages: { id: string; hours: number; price: number }[];
}) {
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
    >
      {packages.length > 1 && (
        <Field id={`pkg-${classId}`} label={t('choosePackage')}>
          <Select id={`pkg-${classId}`} name="packageId" defaultValue={packages[0]?.id}>
            {packages.map((p) => (
              <option key={p.id} value={p.id}>
                {t('packageOption', { hours: p.hours, price: formatRupiah(p.price) })}
              </option>
            ))}
          </Select>
        </Field>
      )}
    </ConfirmDialog>
  );
}
