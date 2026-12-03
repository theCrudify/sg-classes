import type { Database } from '../../src/core/db/Database.js';

export const SEED_CLASS = '00000000-0000-4000-8000-000000001001';

/**
 * Resets domain data to the base seed between tests. TRUNCATE skips the row-level
 * append-only triggers, which is what a test reset needs and production code never does.
 */
export async function resetDomain(db: Database): Promise<void> {
  await db.client.$executeRawUnsafe(`
    truncate app.account_credits, app.class_costs, app.tutor_payouts, app.notifications, app.attendance, app.refunds, app.tutor_earnings, app.logbook_reviews, app.logbook_entries, app.logbooks, app.hour_ledger,
             app.invoices, app.lessons, app.enrollments, app.audit_log cascade`);
  await db.client.$executeRawUnsafe(`delete from app.classes where id <> '${SEED_CLASS}'`);
  await db.client.$executeRawUnsafe(`
    update app.classes set name = 'Math Olympiad — Group A', tutor_id = '00000000-0000-4000-8000-0000000000b1',
      capacity = 2, package_hours = 12, status = 'active' where id = '${SEED_CLASS}'`);
  await db.client.$executeRawUnsafe(`
    update app.class_rates set student_rate = 150000, tutor_rate = 100000 where class_id = '${SEED_CLASS}'`);
  await db.client.$executeRawUnsafe(
    `update app.app_settings set value = '180' where key = 'low_balance_minutes'`,
  );
  await db.client.$executeRawUnsafe(
    `update app.app_settings set value = '0' where key = 'tutor_withholding_rate_bp'`,
  );
}

/** Runs one SQL statement as the database owner, for arranging state the API cannot (time travel). */
export function sql(db: Database, statement: string): Promise<number> {
  return db.client.$executeRawUnsafe(statement);
}
