/** Whole minutes. Immutable. */
export class Minutes {
  private constructor(readonly value: number) {}

  static of(value: number): Minutes {
    if (!Number.isInteger(value)) throw new RangeError(`Minutes must be whole, got ${value}`);
    return new Minutes(value);
  }

  static fromHours(hours: number): Minutes {
    return Minutes.of(hours * 60);
  }

  static between(start: Date, end: Date): Minutes {
    return Minutes.of(Math.round((end.getTime() - start.getTime()) / 60_000));
  }

  min(other: Minutes): Minutes {
    return this.value <= other.value ? this : other;
  }

  minus(other: Minutes): Minutes {
    return Minutes.of(this.value - other.value);
  }

  get hours(): number {
    return this.value / 60;
  }
}
