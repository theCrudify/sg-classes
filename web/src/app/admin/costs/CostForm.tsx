'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { Field, Input, Select } from '@/components/ui/Field';
import { FormError, SubmitButton } from '@/components/ui/FormBits';
import { useToast } from '@/components/ui/Toast';
import type { ActionResult } from '@/lib/api/errors';
import { createCostAction } from '@/features/costs/costs.actions';

export function CostForm({
  month,
  classes,
  categories,
}: {
  month: string;
  classes: { id: string; name: string }[];
  categories: { code: string; label: string }[];
}) {
  const t = useTranslations('admin.costs');
  const tv = useTranslations('validation');
  const toast = useToast();
  const router = useRouter();
  const [state, action] = useActionState(async (prev: ActionResult | null, form: FormData) => {
    const r = await createCostAction(prev, form);
    if (r.ok) toast(t('saved'), 'success', { onClose: () => router.push('/admin/costs') });
    return r;
  }, null);
  const err = state && !state.ok ? state.error : undefined;
  const fe = (n: string) => err?.fieldErrors?.[n]?.map((k) => (tv.has(k) ? tv(k) : k));
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <Field id="month" label={t('month')} errors={fe('month')}>
        <Input id="month" name="month" type="month" defaultValue={month} />
      </Field>
      <Field id="classId" label={t('class')}>
        <Select id="classId" name="classId" defaultValue="">
          <option value="">{t('shared')}</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="category" label={t('category')}>
        <Select id="category" name="category">
          {categories.map((c) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="amount" label={t('amount')} errors={fe('amount')}>
        <Input id="amount" name="amount" type="number" min={1} step={1000} required />
      </Field>
      <SubmitButton>{t('add')}</SubmitButton>
      <div className="sm:col-span-5">
        <Field id="note" label={t('note')}>
          <Input id="note" name="note" />
        </Field>
      </div>
      {err && !err.fieldErrors && (
        <div className="sm:col-span-5">
          <FormError error={err} />
        </div>
      )}
    </form>
  );
}
