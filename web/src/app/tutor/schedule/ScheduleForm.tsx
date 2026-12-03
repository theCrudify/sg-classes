'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { DateTimeInputWIB, Field, Select } from '@/components/ui/Field';
import { FormError, SubmitButton } from '@/components/ui/FormBits';
import { useToast } from '@/components/ui/Toast';
import type { ActionResult } from '@/lib/api/errors';
import { scheduleLessonAction } from '@/features/lessons/lessons.actions';

/** Times are entered in WIB; past times backfill a lesson while the month is still a draft (D3). */
export function ScheduleForm({ classes }: { classes: { id: string; name: string }[] }) {
  const t = useTranslations('tutor.schedule');
  const tv = useTranslations('validation');
  const toast = useToast();
  const [state, action] = useActionState(async (prev: ActionResult | null, form: FormData) => {
    const r = await scheduleLessonAction(prev, form);
    if (r.ok) toast(t('scheduled'));
    return r;
  }, null);
  const err = state && !state.ok ? state.error : undefined;
  const fe = (n: string) => err?.fieldErrors?.[n]?.map((k) => (tv.has(k) ? tv(k) : k));
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-4 sm:items-end">
      <Field id="classId" label={t('class')} errors={fe('classId')}>
        <Select id="classId" name="classId">
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="startsAt" label={t('start')} errors={fe('startsAt')}>
        <DateTimeInputWIB id="startsAt" name="startsAt" required />
      </Field>
      <Field id="endsAt" label={t('end')} errors={fe('endsAt')}>
        <DateTimeInputWIB id="endsAt" name="endsAt" required />
      </Field>
      <SubmitButton>{t('add')}</SubmitButton>
      {err && !err.fieldErrors && (
        <div className="sm:col-span-4">
          <FormError error={err} />
        </div>
      )}
    </form>
  );
}
