import { ConflictError } from '../core/errors/AppError.js';

interface LessonTimes {
  starts_at: Date;
  ends_at: Date;
}

/** Which lesson actions time allows (D3). Status rules stay in the database triggers. */
export class LessonPolicy {
  /** Cancel and reschedule only before the lesson starts. */
  static assertNotStarted(lesson: LessonTimes, now: Date): void {
    if (lesson.starts_at.getTime() <= now.getTime()) {
      throw new ConflictError(
        'LESSON_ALREADY_STARTED',
        'This lesson has already started. An admin can void it after it ends.',
      );
    }
  }

  /** Void and logbook entries only after the lesson ends. */
  static assertEnded(lesson: LessonTimes, now: Date): void {
    if (lesson.ends_at.getTime() > now.getTime()) {
      throw new ConflictError('LESSON_NOT_ENDED', 'This lesson has not ended yet.');
    }
  }
}
