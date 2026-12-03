import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import { AppError, NotFoundError } from '../../core/errors/AppError.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import type { IAuditRepository } from '../audit/audit.repository.js';
import type { IClassRepository } from '../classes/class.repository.js';
import type { IPackageRepository, PackageRow } from './package.repository.js';
import type { PackageDto } from './package.dto.js';
import { toPackageDto } from './package.mapper.js';

export interface PackageRepos {
  packages: IPackageRepository;
  classes: IClassRepository;
  audit: IAuditRepository;
}

export class PackageService {
  constructor(private readonly uow: IUnitOfWork<PackageRepos>) {}

  async list(classId: string): Promise<PackageDto[]> {
    return this.uow.read(async ({ packages, classes }) => {
      const cls = await classes.findById(classId);
      if (!cls) throw new NotFoundError('Class not found.');
      return (await packages.listForClass(classId, false)).map((p) => toPackageDto(p, cls.student_rate));
    });
  }

  async upsert(admin: AuthUser, classId: string, hours: number, isActive: boolean): Promise<PackageDto[]> {
    await this.uow.run(async ({ packages, classes, audit }) => {
      const cls = await classes.findById(classId);
      if (!cls) throw new NotFoundError('Class not found.');
      const row = await packages.upsert(classId, hours, isActive);
      await audit.record({
        actorId: admin.id,
        action: 'package.upsert',
        entity: 'class',
        entityId: classId,
        after: { hours, isActive, id: row.id },
      });
    });
    return this.list(classId);
  }

  /** The package to invoice: the chosen one if offered, else the class default (scenario 35). */
  static resolve(offered: PackageRow[], packageId: string | undefined, defaultHours: number): number {
    if (!packageId) return defaultHours;
    const hit = offered.find((p) => p.id === packageId && p.is_active);
    if (!hit) throw new AppError('PACKAGE_NOT_OFFERED', 'This class does not offer that package.');
    return hit.hours;
  }
}
