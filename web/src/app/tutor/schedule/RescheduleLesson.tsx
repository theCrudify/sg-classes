'use client';

import { useTranslations } from 'next-intl';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DateTimeInputWIB, Field, Select } from '@/components/ui/Field';
import type { ActionResult } from '@/lib/api/errors';

/** D3 reschedule before start (tutor) and D2 substitute (admin, with tutors). */
export function RescheduleLesson({
  id,
  when,
  startsAt,
  endsAt,
  action,
  tutors,
  tutorId,
}: {
  id: string;
  when: string;
  startsAt: string;
  endsAt: string;
  action: (prev: ActionResult | null, form: FormData) => Promise<ActionResult>;
  tutors?: { id: string; fullName: string }[];
  tutorId?: string;
}) {
  const t = useTranslations('tutor.schedule');
  return (
    <ConfirmDialog
      trigger={tutors ? t('change') : t('reschedule')}
      title={t('rescheduleTitle')}
      message={t('rescheduleMessage', { when })}
      confirmLabel={t('save')}
      done={t('rescheduled')}
      action={action}
      hidden={{ id }}
      triggerVariant="ghost"
    >
      <Field id={`rs-${id}`} label={t('start')}>
        <DateTimeInputWIB id={`rs-${id}`} name="startsAt" defaultValue={startsAt} required />
      </Field>
      <Field id={`re-${id}`} label={t('end')}>
        <DateTimeInputWIB id={`re-${id}`} name="endsAt" defaultValue={endsAt} required />
      </Field>
      {tutors && (
        <Field id={`rt-${id}`} label={t('tutor')}>
          <Select id={`rt-${id}`} name="tutorId" defaultValue={tutorId}>
            {tutors.map((tu) => (
              <option key={tu.id} value={tu.id}>
                {tu.fullName}
              </option>
            ))}
          </Select>
        </Field>
      )}
    </ConfirmDialog>
  );
}
