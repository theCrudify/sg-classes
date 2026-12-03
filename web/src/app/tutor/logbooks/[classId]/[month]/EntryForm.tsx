'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { Field, Textarea } from '@/components/ui/Field';
import { FormError, SubmitButton } from '@/components/ui/FormBits';
import { useToast } from '@/components/ui/Toast';
import type { ActionResult } from '@/lib/api/errors';
import { saveEntryAction } from '@/features/logbooks/logbooks.actions';

type Entry = { topic: string; activities: string; observation: string; recommendation: string } | null;

/** Four required fields, one entry per ended lesson; a second save updates the same entry. */
export function EntryForm({
  lessonId,
  entry,
  readOnly,
}: {
  lessonId: string;
  entry: Entry;
  readOnly: boolean;
}) {
  const t = useTranslations('logbook');
  const tv = useTranslations('validation');
  const toast = useToast();
  const [state, action] = useActionState(async (prev: ActionResult | null, form: FormData) => {
    const r = await saveEntryAction(prev, form);
    if (r.ok) toast(t('saved'));
    return r;
  }, null);
  const err = state && !state.ok ? state.error : undefined;
  const fe = (n: string) => err?.fieldErrors?.[n]?.map((k) => (tv.has(k) ? tv(k) : k));
  const fields = ['topic', 'activities', 'observation', 'recommendation'] as const;
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="lessonId" value={lessonId} />
      {fields.map((f) => (
        <Field key={f} id={`${f}-${lessonId}`} label={t(f)} errors={fe(f)}>
          <Textarea
            id={`${f}-${lessonId}`}
            name={f}
            defaultValue={entry?.[f] ?? ''}
            readOnly={readOnly}
            required
            rows={f === 'topic' ? 1 : 3}
            className={f === 'topic' ? 'min-h-10' : undefined}
          />
        </Field>
      ))}
      {err && !err.fieldErrors && <FormError error={err} />}
      {!readOnly && (
        <div>
          <SubmitButton variant={entry ? 'ghost' : 'primary'}>{entry ? t('update') : t('save')}</SubmitButton>
        </div>
      )}
    </form>
  );
}
