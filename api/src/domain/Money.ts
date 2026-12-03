/** Integer rupiah. Immutable; arithmetic returns new objects and rejects fractions. */
export class Money {
  private constructor(readonly rupiah: number) {}

  static of(rupiah: number | bigint): Money {
    const n = Number(rupiah);
    if (!Number.isSafeInteger(n)) throw new RangeError(`Money must be whole rupiah, got ${rupiah}`);
    return new Money(n);
  }

  times(factor: number): Money {
    if (!Number.isInteger(factor)) throw new RangeError('Use perMinutes() for fractional hours');
    return Money.of(this.rupiah * factor);
  }

  /** Hourly rate × minutes / 60, rounded half-up to the whole rupiah (A3.1). */
  perMinutes(minutes: number): Money {
    if (!Number.isInteger(minutes)) throw new RangeError('Minutes must be whole');
    return Money.of(Math.floor((this.rupiah * minutes) / 60 + 0.5));
  }

  plus(other: Money): Money {
    return Money.of(this.rupiah + other.rupiah);
  }

  minus(other: Money): Money {
    return Money.of(this.rupiah - other.rupiah);
  }

  toBigInt(): bigint {
    return BigInt(this.rupiah);
  }
}
