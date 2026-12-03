'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { Field, Input } from '@/components/ui/Field';
import { FormError, SubmitButton } from '@/components/ui/FormBits';
import { claimAction } from '@/features/invoices/invoices.actions';

/** "I've paid": adds the invoice to the admin's verification queue; it never changes the status (D5). */
export function ClaimForm({ id }: { id: string }) {
  const t = useTranslations('student.invoices');
  const tv = useTranslations('validation');
  const [state, action] = useActionState(claimAction, null);
  if (state?.ok) return <p className="text-sm font-medium">{t('claimed')}</p>;
  const errors = state && !state.ok ? state.error.fieldErrors?.reference?.map((k) => tv(k)) : undefined;
  return (
    <form action={action} className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <input type="hidden" name="id" value={id} />
      <div className="flex-1">
        <Field id={`ref-${id}`} label={t('reference')} errors={errors}>
          <Input
            id={`ref-${id}`}
            name="reference"
            placeholder="BCA 0123456789"
            aria-invalid={Boolean(errors)}
          />
        </Field>
      </div>
      <SubmitButton variant="accent">{t('claim')}</SubmitButton>
      {state && !state.ok && !errors && <FormError error={state.error} />}
    </form>
  );
}
