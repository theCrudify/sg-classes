/** Break-even and seat arithmetic for the class form and the capacity rules (I3, A3.1). */
export class SeatPolicy {
  /** Students needed so revenue per hour covers the tutor: ceil(tutor_rate / student_rate). */
  static breakEvenSeats(studentRate: number, tutorRate: number): number {
    return Math.ceil(tutorRate / studentRate);
  }

  /** A class that cannot profit even when full needs explicit confirmation. */
  static isUnprofitableWhenFull(capacity: number, studentRate: number, tutorRate: number): boolean {
    return capacity * studentRate <= tutorRate;
  }

  static seatsLeft(capacity: number, taken: number): number {
    return Math.max(0, capacity - taken);
  }
}
