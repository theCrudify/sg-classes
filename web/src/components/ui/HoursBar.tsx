import { cn } from './cn';

/** Hours left out of the package; turns danger below the low-balance threshold. */
export function HoursBar({
  minutes,
  ofMinutes,
  low,
  label,
}: {
  minutes: number;
  ofMinutes: number;
  low: boolean;
  label: string;
}) {
  const pct = Math.max(0, Math.min(100, ofMinutes > 0 ? (minutes / ofMinutes) * 100 : 0));
  return (
    <div className="flex flex-col gap-1.5">
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-canvas ring-1 ring-inset ring-cloud"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={ofMinutes}
        aria-valuenow={minutes}
      >
        <div
          className={cn('h-full rounded-full transition-all', low ? 'bg-danger' : 'bg-gold')}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="num text-xs font-medium text-muted">{label}</span>
    </div>
  );
}
