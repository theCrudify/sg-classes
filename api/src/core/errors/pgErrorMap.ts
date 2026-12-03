import { AppError } from './AppError.js';
import { isErrorCode } from './errorCodes.js';

interface DriverCause {
  originalCode?: string;
  originalMessage?: string;
  constraint?: { index?: string };
}

// Constraint names whose violation has a dedicated A8 code. Anything else falls through to
// INTERNAL (or VALIDATION_FAILED for CHECK/FK), so the database stays the last line.
const CONSTRAINT_CODES: Record<string, { code: 'DUPLICATE_ENROLLMENT' | 'LESSON_OVERLAP'; message: string }> =
  {
    enrollments_active_unique: {
      code: 'DUPLICATE_ENROLLMENT',
      message: 'You are already enrolled in this class.',
    },
    lessons_no_tutor_overlap: {
      code: 'LESSON_OVERLAP',
      message: 'The tutor already teaches another lesson at this time.',
    },
  };

function causeOf(err: unknown): DriverCause | undefined {
  if (typeof err !== 'object' || err === null) return undefined;
  const meta = (err as { meta?: { driverAdapterError?: { cause?: DriverCause } } }).meta;
  return meta?.driverAdapterError?.cause;
}

/**
 * Turns a database refusal into the same AppError a service pre-check would raise, so a
 * request that loses a race gets the same answer as one caught early (SPEC B3).
 */
export function mapDatabaseError(err: unknown): AppError | undefined {
  const cause = causeOf(err);
  if (!cause?.originalCode) return undefined;
  const message = cause.originalMessage ?? '';
  const constraint = cause.constraint?.index ?? message.match(/constraint "([^"]+)"/)?.[1];

  if (cause.originalCode === 'P0001') {
    // Triggers raise '<CODE>: <message>'.
    const match = message.match(/^([A-Z_]+):\s*(.*)$/s);
    if (match?.[1] && isErrorCode(match[1])) return new AppError(match[1], match[2] ?? match[1]);
    return undefined;
  }
  if ((cause.originalCode === '23505' || cause.originalCode === '23P01') && constraint) {
    const known = CONSTRAINT_CODES[constraint];
    if (known) return new AppError(known.code, known.message);
  }
  if (cause.originalCode === '23514' || cause.originalCode === '23503' || cause.originalCode === '23502') {
    return new AppError('VALIDATION_FAILED', 'Some values are not allowed.', { constraint });
  }
  return undefined;
}
