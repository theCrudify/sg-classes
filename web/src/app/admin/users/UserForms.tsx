'use client';

import { useActionState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { useTranslations } from 'next-intl';
import { Callout } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Field, Input, Select } from '@/components/ui/Field';
import { FormError, SubmitButton } from '@/components/ui/FormBits';
import type { ActionResult } from '@/lib/api/errors';
import { createUserAction, setActiveAction } from '@/features/users/users.actions';

export function CreateUserForm() {
  const t = useTranslations('admin.users');
  const tv = useTranslations('validation');
  const toast = useToast();
  const [state, action] = useActionState<ActionResult<string> | null, FormData>(async (prev, form) => {
    const r = await createUserAction(prev, form);
    if (r.ok) toast(`${t('created')} ${r.data}`, 'success', { title: t('createdTitle') });
    return r;
  }, null);
  const err = state && !state.ok ? state.error : undefined;
  const fe = (n: string) => err?.fieldErrors?.[n]?.map((k) => (tv.has(k) ? tv(k) : k));
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <Field id="fullName" label={t('name')} errors={fe('fullName')}>
        <Input id="fullName" name="fullName" required />
      </Field>
      <Field id="email" label={t('email')} errors={fe('email')}>
        <Input id="email" name="email" type="email" required />
      </Field>
      <Field id="phone" label={t('phone')} errors={fe('phone')}>
        <Input id="phone" name="phone" placeholder="+62812…" />
      </Field>
      <Field id="role" label={t('role')}>
        <Select id="role" name="role" defaultValue="student">
          <option value="student">{t('roles.student')}</option>
          <option value="tutor">{t('roles.tutor')}</option>
        </Select>
      </Field>
      <div className="sm:col-span-2">
        <SubmitButton>{t('create')}</SubmitButton>
      </div>
      {err && !err.fieldErrors && (
        <div className="sm:col-span-2">
          <FormError error={err} />
        </div>
      )}
      {state?.ok && (
        <div className="sm:col-span-2">
          <Callout>
            {t('created')} <code className="num font-semibold">{state.data}</code>
          </Callout>
        </div>
      )}
    </form>
  );
}

export function ToggleActive({ id, name, active }: { id: string; name: string; active: boolean }) {
  const t = useTranslations('admin.users');
  return (
    <ConfirmDialog
      trigger={active ? t('deactivate') : t('reactivate')}
      title={active ? t('deactivateTitle', { name }) : t('reactivateTitle', { name })}
      message={active ? t('deactivateMessage') : t('reactivateMessage')}
      confirmLabel={active ? t('deactivate') : t('reactivate')}
      done={t('changed')}
      action={setActiveAction}
      hidden={{ id, isActive: active ? 'false' : 'true' }}
      variant={active ? 'destructive' : 'primary'}
      triggerVariant="ghost"
    />
  );
}
