import { describe, expect, it } from 'vitest';
import { Money } from './Money.js';
import { Minutes } from './Minutes.js';
import { InvoiceStateMachine } from './InvoiceStateMachine.js';
import { SeatPolicy } from './SeatPolicy.js';

describe('Money', () => {
  it('is whole rupiah and immutable', () => {
    const rate = Money.of(150000);
    expect(rate.times(12).rupiah).toBe(1800000);
    expect(rate.rupiah).toBe(150000);
    expect(() => Money.of(1.5)).toThrow(RangeError);
  });

  it('rounds per-minute amounts half-up', () => {
    expect(Money.of(100000).perMinutes(90).rupiah).toBe(150000);
    expect(Money.of(100000).perMinutes(45).rupiah).toBe(75000);
    expect(Money.of(1).perMinutes(30).rupiah).toBe(1); // 0.5 rounds up
  });
});

describe('Minutes', () => {
  it('measures whole minutes between two times', () => {
    expect(Minutes.between(new Date('2026-01-05T07:00Z'), new Date('2026-01-05T08:30Z')).value).toBe(90);
    expect(Minutes.fromHours(12).value).toBe(720);
    expect(() => Minutes.of(1.5)).toThrow(RangeError);
  });
});

describe('InvoiceStateMachine', () => {
  it('allows pay and void only from unpaid, revert only from paid', () => {
    expect(InvoiceStateMachine.next('unpaid', 'pay')).toBe('paid');
    expect(InvoiceStateMachine.next('paid', 'revert')).toBe('unpaid');
    expect(() => InvoiceStateMachine.next('paid', 'pay')).toThrow(
      expect.objectContaining({ code: 'INVOICE_NOT_UNPAID' }),
    );
    expect(() => InvoiceStateMachine.next('void', 'void')).toThrow(
      expect.objectContaining({ code: 'INVOICE_NOT_UNPAID' }),
    );
    expect(() => InvoiceStateMachine.next('unpaid', 'revert')).toThrow(
      expect.objectContaining({ code: 'INVOICE_NOT_PAID' }),
    );
  });
});

describe('SeatPolicy', () => {
  it('computes break-even seats and the unprofitable-when-full guard', () => {
    expect(SeatPolicy.breakEvenSeats(150000, 100000)).toBe(1);
    expect(SeatPolicy.breakEvenSeats(40000, 100000)).toBe(3);
    expect(SeatPolicy.isUnprofitableWhenFull(2, 40000, 100000)).toBe(true);
    expect(SeatPolicy.isUnprofitableWhenFull(2, 150000, 100000)).toBe(false);
  });
});
