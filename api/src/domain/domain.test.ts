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

import { WibMonth } from './WibMonth.js';
import { LessonPolicy } from './LessonPolicy.js';

describe('WibMonth', () => {
  it('assigns an instant to its WIB month, not its UTC month', () => {
    expect(WibMonth.of(new Date('2026-01-31T23:00:00Z')).key).toBe('2026-02');
    expect(WibMonth.of(new Date('2026-01-31T16:59:59Z')).key).toBe('2026-01');
  });

  it('knows when a month has ended in WIB', () => {
    const jan = WibMonth.parse('2026-01');
    expect(jan.end.toISOString()).toBe('2026-01-31T17:00:00.000Z');
    expect(jan.hasEnded(new Date('2026-01-31T16:59:00Z'))).toBe(false);
    expect(jan.hasEnded(new Date('2026-01-31T17:00:00Z'))).toBe(true);
    expect(WibMonth.parse('2026-12').next().key).toBe('2027-01');
    expect(() => WibMonth.parse('2026-13')).toThrow(RangeError);
  });
});

describe('LessonPolicy', () => {
  const lesson = { starts_at: new Date('2026-01-05T07:00Z'), ends_at: new Date('2026-01-05T08:30Z') };
  it('allows cancel before start and void after end only', () => {
    expect(() => LessonPolicy.assertNotStarted(lesson, new Date('2026-01-05T06:59Z'))).not.toThrow();
    expect(() => LessonPolicy.assertNotStarted(lesson, new Date('2026-01-05T07:00Z'))).toThrow(
      expect.objectContaining({ code: 'LESSON_ALREADY_STARTED' }),
    );
    expect(() => LessonPolicy.assertEnded(lesson, new Date('2026-01-05T08:00Z'))).toThrow(
      expect.objectContaining({ code: 'LESSON_NOT_ENDED' }),
    );
  });
});

import { EarningsCalculator } from './EarningsCalculator.js';
import { LogbookStateMachine } from './LogbookStateMachine.js';

describe('EarningsCalculator', () => {
  it('is rate x hours, half-up', () => {
    expect(EarningsCalculator.forLesson(100000, 90)).toBe(150000);
    expect(EarningsCalculator.forLesson(100000, 45)).toBe(75000);
    expect(EarningsCalculator.forLesson(100001, 30)).toBe(50001); // 50000.5 rounds up
  });
});

describe('LogbookStateMachine', () => {
  it('follows draft → submitted → changes_requested → submitted → approved', () => {
    expect(LogbookStateMachine.submit('draft')).toBe('submitted');
    expect(LogbookStateMachine.requestChanges('submitted')).toBe('changes_requested');
    expect(LogbookStateMachine.submit('changes_requested')).toBe('submitted');
    expect(LogbookStateMachine.approve('submitted')).toBe('approved');
  });

  it('refuses the wrong transitions with the A8 codes', () => {
    expect(() => LogbookStateMachine.approve('approved')).toThrow(
      expect.objectContaining({ code: 'ALREADY_APPROVED' }),
    );
    expect(() => LogbookStateMachine.approve('draft')).toThrow(
      expect.objectContaining({ code: 'LOGBOOK_NOT_SUBMITTED' }),
    );
    expect(() => LogbookStateMachine.requestChanges('draft')).toThrow(
      expect.objectContaining({ code: 'LOGBOOK_NOT_SUBMITTED' }),
    );
    expect(() => LogbookStateMachine.submit('approved')).toThrow(
      expect.objectContaining({ code: 'LOGBOOK_LOCKED' }),
    );
  });
});
