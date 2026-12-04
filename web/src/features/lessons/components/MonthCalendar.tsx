import Link from 'next/link';
import { cn } from '@/components/ui/cn';
import { formatClock } from '@/lib/format/time';
import { monthGrid, wibDay } from '../calendar';

export type CalendarLesson = {
  id: string;
  startsAt: string;
  endsAt: string;
  mine: boolean;
  cancelled: boolean;
  /** The class colour when several classes share the calendar. */
  color?: string;
};

/**
 * A month in WIB, Monday first. Lessons of the chosen class are solid chips; the tutor's other
 * classes are grey so clashes are visible before they happen; cancelled ones are struck through.
 * Every day links to itself so the side panel can schedule on it.
 */
export function MonthCalendar({
  month,
  selected,
  today,
  lessons,
  hrefFor,
  locale,
  weekdays,
  moreLabel,
}: {
  month: string;
  selected: string;
  today: string;
  lessons: CalendarLesson[];
  hrefFor: (day: string) => string;
  locale: string;
  weekdays: string[];
  moreLabel: (n: number) => string;
}) {
  const byDay = new Map<string, CalendarLesson[]>();
  for (const l of lessons) byDay.set(wibDay(l.startsAt), [...(byDay.get(wibDay(l.startsAt)) ?? []), l]);
  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-cloud">
      <div className="grid grid-cols-7 border-b border-cloud bg-canvas">
        {weekdays.map((w) => (
          <div
            key={w}
            className="px-2 py-2 text-center text-[11px] font-semibold tracking-wider text-navy/70 uppercase"
          >
            {w}
          </div>
        ))}
      </div>
      {monthGrid(month).map((week) => (
        <div key={week[0]!.day} className="grid grid-cols-7 border-b border-cloud last:border-b-0">
          {week.map(({ day, inMonth }) => {
            const list = (byDay.get(day) ?? []).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
            const isSel = day === selected;
            return (
              <Link
                key={day}
                href={hrefFor(day)}
                scroll={false}
                aria-current={isSel ? 'date' : undefined}
                className={cn(
                  'group flex min-h-24 flex-col gap-1 border-r border-cloud p-1.5 text-left transition-colors last:border-r-0 hover:bg-gold-soft/50',
                  !inMonth && 'bg-canvas/60 text-muted',
                  isSel && 'bg-gold-soft ring-2 ring-gold ring-inset',
                )}
              >
                <span
                  className={cn(
                    'num grid size-6 place-items-center rounded-full text-xs font-semibold',
                    day === today && 'bg-navy text-white',
                  )}
                >
                  {Number(day.slice(8))}
                </span>
                {list.slice(0, 3).map((l) => (
                  <span
                    key={l.id}
                    style={l.mine && l.color && !l.cancelled ? { backgroundColor: l.color } : undefined}
                    className={cn(
                      'num truncate rounded px-1.5 py-0.5 text-[11px] font-medium',
                      l.cancelled
                        ? 'text-muted line-through'
                        : l.mine
                          ? 'bg-navy text-white'
                          : 'bg-cloud/70 text-muted',
                    )}
                  >
                    {formatClock(l.startsAt, locale)}–{formatClock(l.endsAt, locale)}
                  </span>
                ))}
                {list.length > 3 && (
                  <span className="text-[11px] text-muted">{moreLabel(list.length - 3)}</span>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </div>
  );
}
