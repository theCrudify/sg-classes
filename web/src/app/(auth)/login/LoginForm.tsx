'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { Field, Input } from '@/components/ui/Field';
import { FormError, SubmitButton } from '@/components/ui/FormBits';
import { loginAction } from '@/features/auth/auth.actions';

export function LoginForm() {
  const t = useTranslations('login');
  const tv = useTranslations('validation');
  const [state, action] = useActionState(loginAction, null);
  const err = (name: string) => {
    const e = state && !state.ok ? state.error.fieldErrors?.[name] : undefined;
    return e?.map((k) => tv(k));
  };
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field id="email" label={t('email')} errors={err('email')}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          aria-invalid={Boolean(err('email'))}
        />
      </Field>
      <Field id="password" label={t('password')} errors={err('password')}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={Boolean(err('password'))}
        />
      </Field>
      {state && !state.ok && state.error.code !== 'VALIDATION_FAILED' && (
        <p
          role="alert"
          className="rounded-[var(--radius-control)] border-l-[3px] border-danger bg-danger-soft/80 px-3 py-2 text-sm text-navy ring-1 ring-inset ring-danger/20"
        >
          {t('failed')}
        </p>
      )}
      {state && !state.ok && state.error.code === 'VALIDATION_FAILED' && !state.error.fieldErrors && (
        <FormError error={state.error} />
      )}
      <div className="pt-1 [&_button]:w-full">
        <SubmitButton>{t('submit')}</SubmitButton>
      </div>
    </form>
  );
}
