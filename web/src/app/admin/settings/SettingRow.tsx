'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { Input } from '@/components/ui/Field';
import { FormError, SubmitButton } from '@/components/ui/FormBits';
import { useToast } from '@/components/ui/Toast';
import type { ActionResult } from '@/lib/api/errors';
import { updateSettingAction } from '@/features/settings/settings.actions';

export function SettingRow({
  settingKey,
  type,
  value,
  min,
  max,
}: {
  settingKey: string;
  type: 'int' | 'text' | 'bool';
  value: number | string | boolean;
  min: number | null;
  max: number | null;
}) {
  const t = useTranslations('admin.settings');
  const toast = useToast();
  const [state, action] = useActionState(async (prev: ActionResult | null, form: FormData) => {
    const r = await updateSettingAction(prev, form);
    if (r.ok) toast(t('saved'));
    return r;
  }, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="key" value={settingKey} />
      <input type="hidden" name="type" value={type} />
      {type === 'bool' ? (
        <input
          type="checkbox"
          name="value"
          defaultChecked={value === true}
          aria-label={settingKey}
          className="h-4 w-4 accent-navy"
        />
      ) : (
        <Input
          name="value"
          aria-label={settingKey}
          type={type === 'int' ? 'number' : 'text'}
          min={min ?? undefined}
          max={max ?? undefined}
          defaultValue={String(value)}
          className="w-32"
        />
      )}
      <SubmitButton variant="ghost">{t('save')}</SubmitButton>
      {state && !state.ok && <FormError error={state.error} />}
    </form>
  );
}
