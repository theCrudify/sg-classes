'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { Field, Input } from '@/components/ui/Field';
import { FormError, SubmitButton } from '@/components/ui/FormBits';
import { changePasswordAction } from '@/features/users/users.actions';

export function PasswordForm() {
  const t = useTranslations('account');
  const tv = useTranslations('validation');
  const [state, action] = useActionState(changePasswordAction, null);
  const err = state && !state.ok ? state.error : undefined;
  const fe = (n: string) => err?.fieldErrors?.[n]?.map((k) => (tv.has(k) ? tv(k) : k));
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field id="password" label={t('newPassword')} hint={t('rules')} errors={fe('password')}>
        <Input id="password" name="password" type="password" autoComplete="new-password" required />
      </Field>
      <Field id="confirm" label={t('confirm')} errors={fe('confirm')}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      {err && !err.fieldErrors && <FormError error={err} />}
      <SubmitButton>{t('save')}</SubmitButton>
    </form>
  );
}
