'use client';

import { startTransition, useActionState, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { Field, Input, Select } from '@/components/ui/Field';
import { Callout } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormBits';
import { useToast } from '@/components/ui/Toast';
import type { ActionResult } from '@/lib/api/errors';
import { scheduleLessonAction } from '@/features/lessons/lessons.actions';
import { durationOptions, lessonTimes } from '@/features/lessons/calendar';

/**
 * Schedules a lesson of one class on the chosen day: a start time and a length, with the end
 * worked out. A past day records a lesson that was forgotten, while that month is a draft.
 */
export function DayLessonForm({
  classId,
  day,
  isPast,
  rules,
  roster,
}: {
  classId: string;
  day: string;
  isPast: boolean;
  rules: { minMinutes: number; maxMinutes: number; stepMinutes: number };
  /** Hours each student has left once already-scheduled lessons are taught. */
  roster: { fullName: string; status: string; afterScheduledMinutes: number }[];
}) {
  const t = useTranslations('tutor.schedule');
  const tv = useTranslations('validation');
  const toast = useToast();
  const router = useRouter();
  const options = durationOptions(rules);
  const [date, setDate] = useState(day);
  const [time, setTime] = useState('14:00');
  const [minutes, setMinutes] = useState(options.includes(90) ? 90 : (options[0] ?? rules.minMinutes));
  const [state, action, pending] = useActionState(async (prev: ActionResult | null, form: FormData) => {
    const r = await scheduleLessonAction(prev, form);
    // After the confirmation, go back to the calendar on the day of the new lesson.
    const at = String(form.get('startsAt') ?? '').slice(0, 10);
    if (r.ok)
      toast(t('scheduled'), 'success', {
        onClose: () => router.push(`/tutor/schedule?class=${classId}&day=${at}`),
      });
    return r;
  }, null);
  const times = date && time ? lessonTimes(date, time, minutes) : null;
  // Students whose paid hours don't cover this lesson; pending ones haven't paid and aren't charged.
  const short = roster.filter((s) => s.status !== 'pending' && s.afterScheduledMinutes < minutes);
  const err = state && !state.ok ? state.error : undefined;
  const fe = (n: string) => err?.fieldErrors?.[n]?.map((k) => (tv.has(k) ? tv(k) : k));
  const hm = (local: string) => local.slice(11);
  return (
    <form
      className="flex flex-col gap-4"
      key={day}
      // Submitted by hand: a form `action` would reset these controlled fields after each try.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <input type="hidden" name="classId" value={classId} />
      <input type="hidden" name="startsAt" value={times?.startsAt ?? ''} />
      <input type="hidden" name="endsAt" value={times?.endsAt ?? ''} />
      <Field id="lesson-date" label={t('date')} errors={fe('startsAt')}>
        <Input id="lesson-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="lesson-time" label={t('startTime')}>
          <Input
            id="lesson-time"
            type="time"
            step={rules.stepMinutes * 60}
            value={time}
            onChange={(e) => setTime(e.target.value)}
            required
          />
        </Field>
        <Field id="lesson-duration" label={t('duration')} errors={fe('endsAt')}>
          <Select id="lesson-duration" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            {options.map((m) => (
              <option key={m} value={m}>
                {t('durationOption', { minutes: m })}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {times && (
        <p className="rounded-[var(--radius-control)] bg-canvas px-3 py-2 text-sm">
          <span className="num font-semibold text-navy">
            {hm(times.startsAt)}–{hm(times.endsAt)} WIB
          </span>
          <span className="text-muted">
            {' '}
            · {t('hoursLong', { hours: String(minutes / 60).replace('.', t('decimal')) })}
          </span>
          {times.endsAt.slice(0, 10) !== times.startsAt.slice(0, 10) && (
            <span className="text-muted"> · {t('nextDay')}</span>
          )}
        </p>
      )}
      {short.length > 0 && (
        <Callout tone="danger">
          {t('overPaid', {
            names: short
              .map((s) =>
                t('overPaidName', {
                  name: s.fullName,
                  hours: String(Math.max(0, Math.round((s.afterScheduledMinutes / 60) * 10) / 10)).replace(
                    '.',
                    t('decimal'),
                  ),
                }),
              )
              .join(', '),
          })}
        </Callout>
      )}
      {isPast && <Callout>{t('pastNote')}</Callout>}
      {err && !err.fieldErrors && <FormError error={err} />}
      <Button type="submit" disabled={pending}>
        {t('add')}
      </Button>
    </form>
  );
}
