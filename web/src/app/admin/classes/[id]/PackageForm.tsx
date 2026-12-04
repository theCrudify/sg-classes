'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { Field, Input } from '@/components/ui/Field';
import { FormError, SubmitButton } from '@/components/ui/FormBits';
import type { ActionResult } from '@/lib/api/errors';
import { useToast } from '@/components/ui/Toast';

export function PackageForm({
  action,
}: {
  action: (prev: ActionResult | null, form: FormData) => Promise<ActionResult>;
}) {
  const t = useTranslations('admin.packages');
  const toast = useToast();
  const [state, formAction] = useActionState(async (prev: ActionResult | null, form: FormData) => {
    const r = await action(prev, form);
    if (r.ok) toast(t('added'));
    return r;
  }, null);
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <Field id="pkg-hours" label={t('hours')}>
        <Input id="pkg-hours" name="hours" type="number" min={1} max={200} className="w-28" required />
      </Field>
      <SubmitButton variant="ghost">{t('add')}</SubmitButton>
      {state && !state.ok && <FormError error={state.error} />}
    </form>
  );
}
