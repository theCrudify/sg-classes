import { getTranslations } from 'next-intl/server';
import { HoursBar } from '@/components/ui/HoursBar';
import { Money } from '@/components/ui/Money';
import { StatusBadge } from '@/components/ui/StatusBadge';

type Spec = {
  name: string;
  description: string;
  capacity: number;
  packageHours: number;
  tutorRate: number;
  seatsTaken: number;
  unsettledMinutes: number;
  roster: { fullName: string; status: string; balanceMinutes: number; afterScheduledMinutes: number }[];
};

/**
 * What a tutor needs before scheduling a class: the package, who is on it with the hours they
 * have paid for (and what is left once the scheduled lessons are taught), their own rate and the
 * allowed lesson length. Hours only: tutors never see the student rate (A6).
 */
export async function ClassSpec({
  spec,
  rules,
  scheduledInMonth,
  monthLabel,
}: {
  spec: Spec;
  rules: { minMinutes: number; maxMinutes: number; stepMinutes: number };
  scheduledInMonth: { lessons: number; minutes: number };
  monthLabel: string;
}) {
  const t = await getTranslations('tutor.spec');
  const hours = (m: number) => String(Math.round((m / 60) * 10) / 10).replace('.', t('decimal'));
  const paying = spec.roster.filter((s) => s.status !== 'pending');
  const lowest = paying.length ? Math.min(...paying.map((s) => s.afterScheduledMinutes)) : null;
  const rows: [string, React.ReactNode][] = [
    [t('package'), t('packageValue', { hours: spec.packageHours })],
    [t('seats'), t('seatsValue', { taken: spec.seatsTaken, capacity: spec.capacity })],
    [t('rate'), <Money key="r" amount={spec.tutorRate} />],
    [
      t('length'),
      t('lengthValue', { min: rules.minMinutes, max: rules.maxMinutes, step: rules.stepMinutes }),
    ],
    [
      t('scheduled', { month: monthLabel }),
      t('scheduledValue', {
        lessons: scheduledInMonth.lessons,
        hours: hours(scheduledInMonth.minutes),
      }),
    ],
    [t('unsettled'), t('hoursValue', { hours: hours(spec.unsettledMinutes) })],
  ];
  return (
    <div className="flex flex-col gap-4">
      {spec.description && <p className="text-sm leading-relaxed text-muted">{spec.description}</p>}
      <dl className="flex flex-col divide-y divide-cloud text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-start justify-between gap-3 py-2 first:pt-0">
            <dt className="text-muted">{k}</dt>
            <dd className="num text-right font-semibold text-navy">{v}</dd>
          </div>
        ))}
      </dl>
      {lowest !== null && (
        <p
          className={
            lowest < rules.minMinutes
              ? 'rounded-[var(--radius-control)] bg-danger-soft px-3 py-2 text-sm text-danger-strong'
              : 'rounded-[var(--radius-control)] bg-success-soft px-3 py-2 text-sm text-success-strong'
          }
        >
          {lowest < rules.minMinutes
            ? t('coverShort', { hours: hours(Math.max(0, lowest)) })
            : t('coverOk', { hours: hours(lowest) })}
        </p>
      )}
      <div>
        <p className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">{t('students')}</p>
        {spec.roster.length === 0 ? (
          <p className="text-sm text-muted">{t('noStudents')}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {spec.roster.map((s) => (
              <li key={s.fullName} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium text-navy">{s.fullName}</span>
                  {s.status !== 'active' && <StatusBadge group="enrollment_statuses" code={s.status} />}
                </div>
                <HoursBar
                  minutes={Math.max(0, s.afterScheduledMinutes)}
                  ofMinutes={spec.packageHours * 60}
                  low={s.status !== 'pending' && s.afterScheduledMinutes < rules.minMinutes}
                  label={t('studentHours', {
                    left: hours(s.balanceMinutes),
                    after: hours(s.afterScheduledMinutes),
                  })}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
