/** Smallest number of students whose payments exceed the tutor's pay for the same hours. */
export function profitableFrom(studentRate: number, tutorRate: number): number {
  return studentRate > 0 ? Math.floor(tutorRate / studentRate) + 1 : Infinity;
}
