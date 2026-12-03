import { describe, expect, it } from 'vitest';
import { mapDatabaseError } from './pgErrorMap.js';

const prismaError = (cause: object) => ({ meta: { driverAdapterError: { cause } } });

describe('mapDatabaseError', () => {
  it('maps a trigger message to its code', () => {
    const e = mapDatabaseError(
      prismaError({ originalCode: 'P0001', originalMessage: 'CAPACITY_FULL: This class is full.' }),
    );
    expect(e?.code).toBe('CAPACITY_FULL');
    expect(e?.status).toBe(409);
    expect(e?.message).toBe('This class is full.');
  });

  it('maps the live-enrollment unique index to DUPLICATE_ENROLLMENT', () => {
    const e = mapDatabaseError(
      prismaError({ originalCode: '23505', constraint: { index: 'enrollments_active_unique' } }),
    );
    expect(e?.code).toBe('DUPLICATE_ENROLLMENT');
  });

  it('maps the exclusion constraint to LESSON_OVERLAP', () => {
    const e = mapDatabaseError(
      prismaError({
        originalCode: '23P01',
        originalMessage: 'conflicting key value violates exclusion constraint "lessons_no_tutor_overlap"',
      }),
    );
    expect(e?.code).toBe('LESSON_OVERLAP');
  });

  it('maps CHECK and foreign key violations to VALIDATION_FAILED', () => {
    expect(mapDatabaseError(prismaError({ originalCode: '23503' }))?.code).toBe('VALIDATION_FAILED');
  });

  it('leaves unknown errors alone', () => {
    expect(mapDatabaseError(new Error('x'))).toBeUndefined();
    expect(
      mapDatabaseError(prismaError({ originalCode: 'P0001', originalMessage: 'no code here' })),
    ).toBeUndefined();
  });
});
