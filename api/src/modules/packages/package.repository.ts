import type { Tx } from '../../core/db/Database.js';

export interface PackageRow {
  id: string;
  class_id: string;
  hours: number;
  is_active: boolean;
}

export interface IPackageRepository {
  listForClass(classId: string, onlyActive: boolean): Promise<PackageRow[]>;
  /** Active packages of many classes in one query (catalog and student cards). */
  listForClasses(classIds: string[]): Promise<PackageRow[]>;
  find(id: string): Promise<PackageRow | null>;
  upsert(classId: string, hours: number, isActive: boolean): Promise<PackageRow>;
}

const select = { id: true, class_id: true, hours: true, is_active: true } as const;

export class PackageRepository implements IPackageRepository {
  constructor(private readonly db: Tx) {}

  listForClass(classId: string, onlyActive: boolean) {
    return this.db.class_packages.findMany({
      where: { class_id: classId, ...(onlyActive ? { is_active: true } : {}) },
      orderBy: { hours: 'asc' },
      select,
    });
  }

  listForClasses(classIds: string[]) {
    if (classIds.length === 0) return Promise.resolve([]);
    return this.db.class_packages.findMany({
      where: { class_id: { in: classIds }, is_active: true },
      orderBy: { hours: 'asc' },
      select,
    });
  }

  find(id: string) {
    return this.db.class_packages.findUnique({ where: { id }, select });
  }

  upsert(classId: string, hours: number, isActive: boolean) {
    return this.db.class_packages.upsert({
      where: { class_id_hours: { class_id: classId, hours } },
      create: { class_id: classId, hours, is_active: isActive },
      update: { is_active: isActive },
      select,
    });
  }
}
