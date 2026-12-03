import { ROLE } from '../codes.generated.js';
import { Router } from 'express';
import { requireRole } from '../middlewares/requireRole.js';

/** One router per route prefix; the prefix's role guard is applied once, here. */
export interface RoleRouters {
  any: Router;
  admin: Router;
  tutor: Router;
  student: Router;
}

export function createRoleRouters(): RoleRouters {
  const admin = Router();
  const tutor = Router();
  const student = Router();
  admin.use(requireRole(ROLE.admin));
  tutor.use(requireRole(ROLE.tutor));
  student.use(requireRole(ROLE.student));
  return { any: Router(), admin, tutor, student };
}
