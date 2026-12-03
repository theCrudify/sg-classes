'use client';

import { useActionState, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import type { ActionResult } from '@/lib/api/errors';
import { Button, type ButtonVariant } from './Button';
import { Dialog } from './Dialog';
import { FormError, SubmitButton } from './FormBits';
import { useToast } from './Toast';

/**
 * Every money, approval or destructive action confirms first and states the consequence in
 * numbers (C6). Children are the form's extra fields (method, reference, reason …).
 */
export function ConfirmDialog({
  trigger,
  title,
  message,
  confirmLabel,
  done,
  action,
  hidden,
  children,
  variant = 'primary',
  triggerVariant,
}: {
  trigger: string;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  done: string;
  action: (prev: ActionResult | null, form: FormData) => Promise<ActionResult>;
  hidden?: Record<string, string>;
  children?: ReactNode;
  variant?: ButtonVariant;
  triggerVariant?: ButtonVariant;
}) {
  const t = useTranslations('common');
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(async (prev: ActionResult | null, form: FormData) => {
    const result = await action(prev, form);
    if (result.ok) {
      setOpen(false);
      toast(done);
    }
    return result;
  }, null);
  return (
    <>
      <Button size="sm" variant={triggerVariant ?? variant} onClick={() => setOpen(true)}>
        {trigger}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title}>
        <form action={formAction} className="flex flex-col gap-4">
          {Object.entries(hidden ?? {}).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <div className="text-sm">{message}</div>
          {children}
          {state && !state.ok && <FormError error={state.error} />}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t('cancel')}
            </Button>
            <SubmitButton variant={variant}>{confirmLabel}</SubmitButton>
          </div>
        </form>
      </Dialog>
    </>
  );
}
