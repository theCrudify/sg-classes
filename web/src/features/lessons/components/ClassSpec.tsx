import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/Badge';
import { Money } from '@/components/ui/Money';

type Spec = {
  name: string;
  description: string;
  capacity: number;
  packageHours: number;
  tutorRate: number;
  seatsTaken: number;
  roster: { fullName: string }[];
};

/**
 * What a tutor needs before scheduling a class: the package, who is on it, their own rate and
 * the allowed lesson length. Tutors never see the student rate (A6).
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
        hours: String(scheduledInMonth.minutes / 60).replace('.', t('decimal')),
      }),
    ],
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
      <div>
        <p className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">{t('students')}</p>
        {spec.roster.length === 0 ? (
          <p className="text-sm text-muted">{t('noStudents')}</p>
        ) : (
          <ul className="flex flex-wrap gap-1.5">
            {spec.roster.map((s) => (
              <li key={s.fullName}>
                <Badge tone="neutral">{s.fullName}</Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
