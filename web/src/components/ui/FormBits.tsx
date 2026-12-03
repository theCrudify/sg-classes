'use client';

import { useFormStatus } from 'react-dom';
import { useTranslations } from 'next-intl';
import type { ActionError } from '@/lib/api/errors';
import { Button, type ButtonVariant } from './Button';

/** Disabled while the action is pending, so a form is never sent twice (C6). */
export function SubmitButton({
  children,
  variant = 'primary',
}: {
  children: React.ReactNode;
  variant?: ButtonVariant;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} disabled={pending} aria-busy={pending}>
      {children}
    </Button>
  );
}

/** The translated A8 error of an action, in place. */
export function FormError({ error }: { error?: ActionError }) {
  const t = useTranslations('errors');
  if (!error) return null;
  return (
    <p
      role="alert"
      className="rounded-[var(--radius-control)] border-l-[3px] border-danger bg-danger-soft/80 px-3 py-2 text-sm text-navy ring-1 ring-inset ring-danger/20"
    >
      {t(error.code, error.values ?? {})}
    </p>
  );
}

/** Field errors for one form field name, translated where the API sent a key. */
export function fieldErrors(error: ActionError | undefined, name: string): string[] | undefined {
  if (!error?.fieldErrors) return undefined;
  const hit =
    error.fieldErrors[name] ?? error.fieldErrors[`body.${name}`] ?? error.fieldErrors[`query.${name}`];
  return hit && hit.length > 0 ? hit : undefined;
}
