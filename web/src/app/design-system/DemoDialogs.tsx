'use client';

import { useTranslations } from 'next-intl';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

async function noop() {
  return { ok: true as const };
}

export function DemoDialogs() {
  const t = useTranslations('designSystem');
  const toast = useToast();
  return (
    <div className="flex flex-wrap gap-3">
      <ConfirmDialog
        trigger={t('openDialog')}
        title={t('dialogTitle')}
        message={t('dialogMessage')}
        confirmLabel={t('primary')}
        done={t('toast')}
        action={noop}
      />
      <Button size="sm" variant="ghost" onClick={() => toast(t('toast'))}>
        {t('showToast')}
      </Button>
    </div>
  );
}
