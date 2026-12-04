'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { FormError, SubmitButton } from '@/components/ui/FormBits';
import { useToast } from '@/components/ui/Toast';
import type { ActionResult } from '@/lib/api/errors';
import { saveEntryAction } from '@/features/logbooks/logbooks.actions';

type Entry = { topic: string; activities: string; observation: string; recommendation: string } | null;
type Mark = { enrollmentId: string; studentName: string; present: boolean | null };

/**
 * Four required fields, one entry per ended lesson; a second save updates the same entry.
 * Attendance checkboxes are saved with the entry and never change what students are charged.
 */
export function EntryForm({
  lessonId,
  entry,
  readOnly,
  roster,
}: {
  lessonId: string;
  entry: Entry;
  readOnly: boolean;
  roster: Mark[];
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
  const longFields = ['activities', 'observation', 'recommendation'] as const;
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="lessonId" value={lessonId} />
      <Field id={`topic-${lessonId}`} label={t('topic')} errors={fe('topic')}>
        <Input
          id={`topic-${lessonId}`}
          name="topic"
          placeholder={t('topicPlaceholder')}
          defaultValue={entry?.topic ?? ''}
          readOnly={readOnly}
          required
        />
      </Field>
      <div className="grid gap-4 lg:grid-cols-3">
        {longFields.map((f) => (
          <Field key={f} id={`${f}-${lessonId}`} label={t(f)} errors={fe(f)}>
            <Textarea
              id={`${f}-${lessonId}`}
              name={f}
              placeholder={t(`${f}Placeholder`)}
              defaultValue={entry?.[f] ?? ''}
              readOnly={readOnly}
              required
              rows={3}
            />
          </Field>
        ))}
      </div>
      {roster.length > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">{t('attendance')}</legend>
          <div className="flex flex-wrap gap-2">
            {roster.map((m) => (
              <label
                key={m.enrollmentId}
                className="flex cursor-pointer items-center gap-2 rounded-full border border-cloud bg-white px-3 py-1.5 text-sm has-[:checked]:border-navy/40 has-[:checked]:bg-canvas"
              >
                <input type="hidden" name={`roster:${m.enrollmentId}`} value="1" />
                <input
                  type="checkbox"
                  name={`present:${m.enrollmentId}`}
                  defaultChecked={m.present !== false}
                  disabled={readOnly}
                  className="size-4 accent-navy"
                />
                {m.studentName}
              </label>
            ))}
          </div>
          <p className="text-xs text-muted">{t('attendanceHint')}</p>
        </fieldset>
      )}
      {err && !err.fieldErrors && <FormError error={err} />}
      {!readOnly && (
        <div className="flex justify-end">
          <SubmitButton variant={entry ? 'ghost' : 'primary'}>{entry ? t('update') : t('save')}</SubmitButton>
        </div>
      )}
    </form>
  );
}
