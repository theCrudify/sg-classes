/** Lessons already taught that the admin has not approved yet; upcoming lessons are not money owed. */
export function taughtPending(lines: { status: string; amount: number }[]): number {
  return lines
    .filter((l) => l.status === 'awaiting_entry' || l.status === 'awaiting_approval')
    .reduce((sum, l) => sum + l.amount, 0);
}
