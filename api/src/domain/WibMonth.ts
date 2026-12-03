// WIB is UTC+7 with no daylight saving, so month boundaries are fixed offsets (A3.1).
const WIB_OFFSET_MS = 7 * 3_600_000;

/** A calendar month in WIB, keyed as YYYY-MM and stored as its first day. */
export class WibMonth {
  private constructor(
    readonly year: number,
    readonly month: number, // 1-12
  ) {}

  static parse(key: string): WibMonth {
    const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(key);
    if (!m) throw new RangeError(`Invalid month ${key}`);
    return new WibMonth(Number(m[1]), Number(m[2]));
  }

  static of(instant: Date): WibMonth {
    const wib = new Date(instant.getTime() + WIB_OFFSET_MS);
    return new WibMonth(wib.getUTCFullYear(), wib.getUTCMonth() + 1);
  }

  /** The stored month key: the first day as a date (midnight UTC, as Postgres `date` reads). */
  static fromDateKey(d: Date): WibMonth {
    return new WibMonth(d.getUTCFullYear(), d.getUTCMonth() + 1);
  }

  get key(): string {
    return `${this.year}-${String(this.month).padStart(2, '0')}`;
  }

  get dateKey(): Date {
    return new Date(Date.UTC(this.year, this.month - 1, 1));
  }

  /** The first instant of the month in WIB. */
  get start(): Date {
    return new Date(Date.UTC(this.year, this.month - 1, 1) - WIB_OFFSET_MS);
  }

  /** The first instant of the next month in WIB. */
  get end(): Date {
    return this.next().start;
  }

  next(): WibMonth {
    return this.month === 12 ? new WibMonth(this.year + 1, 1) : new WibMonth(this.year, this.month + 1);
  }

  previous(): WibMonth {
    return this.month === 1 ? new WibMonth(this.year - 1, 12) : new WibMonth(this.year, this.month - 1);
  }

  hasEnded(now: Date): boolean {
    return now.getTime() >= this.end.getTime();
  }
}
