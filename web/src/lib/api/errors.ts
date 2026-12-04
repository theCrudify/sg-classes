import type { ApiError } from './ApiClient';

/** Every A8 error code; each has a message in en.json and id.json under errors.<CODE>. */
export const ERROR_CODES = [
  'VALIDATION_FAILED',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'INVALID_LESSON_TIME',
  'DUPLICATE_ENROLLMENT',
  'CAPACITY_FULL',
  'CAPACITY_BELOW_ENROLLED',
  'LESSON_OVERLAP',
  'TUTOR_SCHEDULE_CONFLICT',
  'LESSON_NOT_ENDED',
  'LESSON_ALREADY_STARTED',
  'LOGBOOK_LOCKED',
  'LOGBOOK_INCOMPLETE',
  'LOGBOOK_NOT_SUBMITTED',
  'ALREADY_APPROVED',
  'INVOICE_NOT_UNPAID',
  'INVOICE_NOT_PAID',
  'PAYMENT_ALREADY_CONSUMED',
  'INTERNAL',
  'CLASS_NOT_ARCHIVABLE',
  'MONTH_NOT_ENDED',
  'PACKAGE_NOT_OFFERED',
  'REFUND_EXCEEDS_BALANCE',
  'PAYOUT_MONTH_OPEN',
  'ADJUSTMENT_TOO_LARGE',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export interface ActionError {
  code: ErrorCode;
  /** Values for the message ({className}, {count} …). */
  values?: Record<string, string | number>;
  fieldErrors?: Record<string, string[]>;
}

export type ActionResult<T = void> = { ok: true; data?: T } | { ok: false; error: ActionError };

export function isErrorCode(code: string): code is ErrorCode {
  return (ERROR_CODES as readonly string[]).includes(code);
}

/** API error → the message key and values the UI shows (C3). */
export function toActionError(e: ApiError): ActionError {
  const code = isErrorCode(e.code) ? e.code : 'INTERNAL';
  const d = e.body.details as Record<string, unknown>;
  const values: Record<string, string | number> = {};
  if (code === 'LESSON_OVERLAP') {
    const c = d.conflictingLesson as { className?: string } | undefined;
    values.className = c?.className ?? '';
  }
  if (code === 'LOGBOOK_INCOMPLETE') values.count = Array.isArray(d.missing) ? d.missing.length : 0;
  if (code === 'TUTOR_SCHEDULE_CONFLICT') values.count = Array.isArray(d.conflicts) ? d.conflicts.length : 0;
  if (code === 'CAPACITY_BELOW_ENROLLED') values.count = Number(d.seatsTaken ?? 0);
  if (code === 'ADJUSTMENT_TOO_LARGE') values.hours = Number(d.maxMinutes ?? 0) / 60;
  const fieldErrors = (d.fieldErrors as Record<string, string[]> | undefined) ?? undefined;
  return { code, values, fieldErrors };
}
