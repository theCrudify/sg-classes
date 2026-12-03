import { z } from 'zod';
import type { RequestDto } from '../../core/middlewares/validate.js';

export const Package = z
  .object({ id: z.uuid(), hours: z.number().int(), isActive: z.boolean(), price: z.number().int() })
  .meta({ id: 'Package' });
export type PackageDto = z.infer<typeof Package>;
export const PackageList = z.object({ items: z.array(Package) }).meta({ id: 'PackageList' });

export const ClassPackagesRequest = { params: z.object({ id: z.uuid() }).strict() };
export type ClassPackagesDto = RequestDto<typeof ClassPackagesRequest>;
export const UpsertPackageRequest = {
  params: z.object({ id: z.uuid() }).strict(),
  body: z
    .object({ hours: z.number().int().min(1).max(200), isActive: z.boolean().default(true) })
    .strict()
    .meta({ id: 'UpsertPackageBody' }),
};
export type UpsertPackageDto = RequestDto<typeof UpsertPackageRequest>;
