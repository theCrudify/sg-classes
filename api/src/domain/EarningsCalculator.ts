import { Money } from './Money.js';

/** Tutor earnings = tutor rate × lesson hours, rounded half-up to the rupiah (A3.6). */
export class EarningsCalculator {
  static forLesson(hourlyRate: number | bigint, minutes: number): number {
    return Money.of(hourlyRate).perMinutes(minutes).rupiah;
  }
}
