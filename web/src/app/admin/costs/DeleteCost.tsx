'use client';

import { useTranslations } from 'next-intl';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { deleteCostAction } from '@/features/costs/costs.actions';

export function DeleteCost({ id, amount }: { id: string; amount: string }) {
  const t = useTranslations('admin.costs');
  return (
    <ConfirmDialog
      trigger={t('delete')}
      title={t('deleteTitle')}
      message={t('deleteMessage', { amount })}
      confirmLabel={t('delete')}
      done={t('deleted')}
      action={deleteCostAction}
      hidden={{ id }}
      variant="destructive"
      triggerVariant="ghost"
    />
  );
}
