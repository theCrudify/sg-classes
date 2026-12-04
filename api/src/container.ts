import type { Env } from './config/env.js';
import { Database, type Tx } from './core/db/Database.js';
import { UnitOfWork } from './core/db/UnitOfWork.js';
import { Authenticator } from './core/middlewares/authenticate.js';
import { SystemClock, type Clock } from './lib/clock.js';
import { AuditRepository } from './modules/audit/audit.repository.js';
import { AuditService } from './modules/audit/audit.service.js';
import { AuditController } from './modules/audit/audit.controller.js';
import { ProfileRepository } from './modules/auth/auth.repository.js';
import { AuthService } from './modules/auth/auth.service.js';
import { AuthController } from './modules/auth/auth.controller.js';
import { ClassRepository } from './modules/classes/class.repository.js';
import { ClassService } from './modules/classes/class.service.js';
import { ClassController } from './modules/classes/class.controller.js';
import { EnrollmentRepository } from './modules/enrollments/enrollment.repository.js';
import { EnrollmentService } from './modules/enrollments/enrollment.service.js';
import { EnrollmentController } from './modules/enrollments/enrollment.controller.js';
import { InvoiceRepository } from './modules/invoices/invoice.repository.js';
import { InvoiceService } from './modules/invoices/invoice.service.js';
import { InvoiceController } from './modules/invoices/invoice.controller.js';
import { LedgerRepository } from './modules/ledger/ledger.repository.js';
import { LedgerService } from './modules/ledger/ledger.service.js';
import { LedgerController } from './modules/ledger/ledger.controller.js';
import { SettlementRepository } from './modules/ledger/settlement.repository.js';
import { SettlementService } from './modules/ledger/settlement.service.js';
import { LessonRepository } from './modules/lessons/lesson.repository.js';
import { LessonService } from './modules/lessons/lesson.service.js';
import { LessonController } from './modules/lessons/lesson.controller.js';
import { InternalService } from './modules/internal/internal.service.js';
import { AttendanceRepository } from './modules/attendance/attendance.repository.js';
import { AttendanceService } from './modules/attendance/attendance.service.js';
import { AttendanceController } from './modules/attendance/attendance.controller.js';
import { PackageRepository } from './modules/packages/package.repository.js';
import { PackageService } from './modules/packages/package.service.js';
import { PackageController } from './modules/packages/package.controller.js';
import { RefundRepository } from './modules/refunds/refund.repository.js';
import { RefundService } from './modules/refunds/refund.service.js';
import { RefundController } from './modules/refunds/refund.controller.js';
import { NotificationRepository } from './modules/notifications/notification.repository.js';
import { NotificationService } from './modules/notifications/notification.service.js';
import { NotificationController } from './modules/notifications/notification.controller.js';
import { EmailChannel, InAppChannel, WhatsAppChannel } from './modules/notifications/channels.js';
import { PayoutRepository } from './modules/payouts/payout.repository.js';
import { PayoutService } from './modules/payouts/payout.service.js';
import { PayoutController } from './modules/payouts/payout.controller.js';
import { CostRepository } from './modules/costs/cost.repository.js';
import { CostService } from './modules/costs/cost.service.js';
import { CostController } from './modules/costs/cost.controller.js';
import { CreditRepository } from './modules/ledger/credit.repository.js';
import { DocumentRepository } from './modules/documents/document.repository.js';
import { DocumentService } from './modules/documents/document.service.js';
import { DocumentController } from './modules/documents/document.controller.js';
import { UserRepository } from './modules/users/user.repository.js';
import { UserService } from './modules/users/user.service.js';
import { UserController } from './modules/users/user.controller.js';
import { SupabaseAdmin } from './lib/SupabaseAdmin.js';
import { EarningsRepository } from './modules/earnings/earnings.repository.js';
import { EarningsService } from './modules/earnings/earnings.service.js';
import { EarningsController } from './modules/earnings/earnings.controller.js';
import { LogbookRepository } from './modules/logbooks/logbook.repository.js';
import { LogbookService } from './modules/logbooks/logbook.service.js';
import { LogbookController } from './modules/logbooks/logbook.controller.js';
import { ReportRepository } from './modules/reports/report.repository.js';
import { ReportService } from './modules/reports/report.service.js';
import { ReportController } from './modules/reports/report.controller.js';
import { InternalController } from './modules/internal/internal.controller.js';
import { MetaRepository } from './modules/meta/meta.repository.js';
import { MetaService } from './modules/meta/meta.service.js';
import { MetaController } from './modules/meta/meta.controller.js';
import { SettingsRepository } from './modules/settings/settings.repository.js';
import { SettingsService } from './modules/settings/settings.service.js';
import { SettingsController } from './modules/settings/settings.controller.js';

/** Every repository bound to one client: the pool for reads, a transaction inside UnitOfWork.run. */
function repositories(tx: Tx) {
  return {
    attendance: new AttendanceRepository(tx),
    audit: new AuditRepository(tx),
    classes: new ClassRepository(tx),
    costs: new CostRepository(tx),
    credits: new CreditRepository(tx),
    documents: new DocumentRepository(tx),
    enrollments: new EnrollmentRepository(tx),
    invoices: new InvoiceRepository(tx),
    earnings: new EarningsRepository(tx),
    ledger: new LedgerRepository(tx),
    logbooks: new LogbookRepository(tx),
    notifications: new NotificationRepository(tx),
    packages: new PackageRepository(tx),
    payouts: new PayoutRepository(tx),
    refunds: new RefundRepository(tx),
    reports: new ReportRepository(tx),
    lessons: new LessonRepository(tx),
    settlement: new SettlementRepository(tx),
    settings: new SettingsRepository(tx),
    users: new UserRepository(tx),
  };
}

/**
 * Composition root: builds everything once per process (warm serverless instances reuse it).
 * Handlers never `new` a service or repository.
 */
export function buildContainer(env: Env, overrides: { db?: Database; clock?: Clock } = {}) {
  const db = overrides.db ?? new Database(env.DATABASE_URL, env.DB_POOL_MAX);
  const clock = overrides.clock ?? new SystemClock();
  const uow = new UnitOfWork(db, repositories);

  const authService = new AuthService(new ProfileRepository(db.client), clock);
  const settings = new SettingsService(uow, clock);
  const classes = new ClassService(uow, settings, clock);
  const settlement = new SettlementService(uow, settings, clock);
  const enrollments = new EnrollmentService(uow, settings, clock, settlement);
  const invoices = new InvoiceService(uow, settings, clock, settlement);
  const ledger = new LedgerService(uow, settlement, clock, settings);
  const lessons = new LessonService(uow, clock);
  const earnings = new EarningsService(uow, clock);
  const logbooks = new LogbookService(uow, earnings, clock);
  const reports = new ReportService(uow, settings, settlement, clock);
  const refunds = new RefundService(uow, clock);
  const notifications = new NotificationService(uow, settings, clock, [
    new InAppChannel(),
    new EmailChannel(env.RESEND_API_KEY, env.EMAIL_FROM),
    new WhatsAppChannel(env.WHATSAPP_API_URL, env.WHATSAPP_API_KEY),
  ]);
  const payouts = new PayoutService(uow, settings, clock);
  for (const s of [enrollments, settlement, lessons, logbooks, refunds, payouts]) s.notifier = notifications;

  return {
    db,
    clock,
    settings,
    settlement,
    refunds,
    authenticator: new Authenticator(
      { supabaseUrl: env.SUPABASE_URL, jwtSecret: env.SUPABASE_JWT_SECRET },
      authService,
    ),
    controllers: {
      auth: new AuthController(authService),
      meta: new MetaController(new MetaService(new MetaRepository(db.client), settings)),
      settings: new SettingsController(settings),
      audit: new AuditController(new AuditService(uow)),
      classes: new ClassController(classes),
      enrollments: new EnrollmentController(enrollments),
      invoices: new InvoiceController(invoices),
      ledger: new LedgerController(ledger),
      lessons: new LessonController(lessons, ledger),
      internal: new InternalController(new InternalService(settlement, notifications)),
      notifications: new NotificationController(notifications),
      payouts: new PayoutController(payouts),
      costs: new CostController(new CostService(uow)),
      documents: new DocumentController(new DocumentService(uow)),
      users: new UserController(
        new UserService(uow, new SupabaseAdmin(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY), authService),
      ),
      earnings: new EarningsController(earnings),
      logbooks: new LogbookController(logbooks),
      reports: new ReportController(reports),
      attendance: new AttendanceController(new AttendanceService(uow, clock)),
      packages: new PackageController(new PackageService(uow)),
      refunds: new RefundController(refunds),
    },
  };
}

export type Container = ReturnType<typeof buildContainer>;
export type Controllers = Container['controllers'];
