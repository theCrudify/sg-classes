import { Router } from 'express';
import { createRoleRouters } from './core/http/RoleRouters.js';
import type { Controllers } from './container.js';
// Importing a routes file also registers its OpenAPI paths.
import { auditRoutes } from './modules/audit/audit.routes.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { classRoutes } from './modules/classes/class.routes.js';
import { enrollmentRoutes } from './modules/enrollments/enrollment.routes.js';
import { invoiceRoutes } from './modules/invoices/invoice.routes.js';
import { ledgerRoutes } from './modules/ledger/ledger.routes.js';
import { lessonRoutes } from './modules/lessons/lesson.routes.js';
import './modules/internal/internal.routes.js';
import { earningsRoutes } from './modules/earnings/earnings.routes.js';
import { logbookRoutes } from './modules/logbooks/logbook.routes.js';
import { reportRoutes } from './modules/reports/report.routes.js';
import { attendanceRoutes } from './modules/attendance/attendance.routes.js';
import { packageRoutes } from './modules/packages/package.routes.js';
import { refundRoutes } from './modules/refunds/refund.routes.js';
import { notificationRoutes } from './modules/notifications/notification.routes.js';
import { payoutRoutes } from './modules/payouts/payout.routes.js';
import { costRoutes } from './modules/costs/cost.routes.js';
import { documentRoutes } from './modules/documents/document.routes.js';
import { userRoutes } from './modules/users/user.routes.js';
import { requireFeature, type IFeatureFlags } from './core/middlewares/requireFeature.js';
import { metaRoutes } from './modules/meta/meta.routes.js';
import { settingsRoutes } from './modules/settings/settings.routes.js';

/** The authenticated part of /api/v1: shared routes plus one guarded router per role prefix. */
export function apiRoutes(c: Controllers, flags: IFeatureFlags): Router {
  const r = createRoleRouters();
  const router = Router();
  router.use(authRoutes(c.auth));
  router.use(metaRoutes(c.meta));
  router.use(notificationRoutes(c.notifications, requireFeature(flags, 'feature_notifications')));

  settingsRoutes(r, c.settings);
  auditRoutes(r, c.audit);
  classRoutes(r, c.classes);
  enrollmentRoutes(r, c.enrollments);
  invoiceRoutes(r, c.invoices);
  ledgerRoutes(r, c.ledger);
  lessonRoutes(r, c.lessons);
  logbookRoutes(r, c.logbooks);
  earningsRoutes(r, c.earnings);
  reportRoutes(r, c.reports, requireFeature(flags, 'feature_costs_forecast'));
  costRoutes(r, c.costs, requireFeature(flags, 'feature_costs_forecast'));
  router.use(documentRoutes(c.documents));
  router.use(userRoutes(r, c.users));
  packageRoutes(r, c.packages);
  attendanceRoutes(r, c.attendance, requireFeature(flags, 'feature_packages'));
  refundRoutes(r, c.refunds, requireFeature(flags, 'feature_refunds'));
  router.use(payoutRoutes(r, c.payouts, requireFeature(flags, 'feature_payouts')));

  router.use(r.any);
  router.use('/admin', r.admin);
  router.use('/tutor', r.tutor);
  router.use('/student', r.student);
  return router;
}
