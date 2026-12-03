'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { Field, Input } from '@/components/ui/Field';
import { FormError, SubmitButton } from '@/components/ui/FormBits';
import type { ActionResult } from '@/lib/api/errors';

export function PackageForm({
  action,
}: {
  action: (prev: ActionResult | null, form: FormData) => Promise<ActionResult>;
}) {
  const t = useTranslations('admin.packages');
  const [state, formAction] = useActionState(action, null);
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
