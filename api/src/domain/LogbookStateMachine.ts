import { LOGBOOK_STATUS, type LogbookStatus } from '../core/codes.generated.js';
import { ConflictError } from '../core/errors/AppError.js';

/**
 * draft → submitted → (changes_requested → submitted)* → approved (D4). The only place that
 * knows which status allows which review action; approved is terminal.
 */
export class LogbookStateMachine {
  static submit(current: LogbookStatus): LogbookStatus {
    if (current === LOGBOOK_STATUS.draft || current === LOGBOOK_STATUS.changes_requested)
      return LOGBOOK_STATUS.submitted;
    throw new ConflictError('LOGBOOK_LOCKED', 'This logbook is already submitted.');
  }

  static approve(current: LogbookStatus): LogbookStatus {
    if (current === LOGBOOK_STATUS.approved)
      throw new ConflictError('ALREADY_APPROVED', 'This logbook is already approved.');
    if (current !== LOGBOOK_STATUS.submitted)
      throw new ConflictError('LOGBOOK_NOT_SUBMITTED', 'Only a submitted logbook can be approved.');
    return LOGBOOK_STATUS.approved;
  }

  static requestChanges(current: LogbookStatus): LogbookStatus {
    if (current !== LOGBOOK_STATUS.submitted) {
      throw new ConflictError(
        'LOGBOOK_NOT_SUBMITTED',
        'Changes can only be requested on a submitted logbook.',
      );
    }
    return LOGBOOK_STATUS.changes_requested;
  }
}
