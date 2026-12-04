import { describe, expect, it } from 'vitest';
import { taughtPending } from './pending';

describe('taughtPending', () => {
  it('counts taught lessons awaiting an entry or approval, not upcoming or approved ones', () => {
    const lines = [
      { status: 'approved', amount: 150000 },
      { status: 'awaiting_approval', amount: 150000 },
      { status: 'awaiting_entry', amount: 200000 },
      { status: 'upcoming', amount: 150000 },
    ];
    expect(taughtPending(lines)).toBe(350000);
  });
});
