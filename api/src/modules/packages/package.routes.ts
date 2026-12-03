import { validate } from '../../core/middlewares/validate.js';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { RoleRouters } from '../../core/http/RoleRouters.js';
import type { PackageController } from './package.controller.js';
import { ClassPackagesRequest, PackageList, UpsertPackageRequest } from './package.dto.js';

const json = <T>(schema: T) => ({ content: { 'application/json': { schema } } });

registry.registerPath({
  method: 'get',
  path: '/admin/classes/{id}/packages',
  tags: ['Admin'],
  summary: 'Package sizes offered by a class',
  request: { params: ClassPackagesRequest.params },
  responses: {
    200: { description: 'Packages', ...json(PackageList) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND'),
  },
});
registry.registerPath({
  method: 'post',
  path: '/admin/classes/{id}/packages',
  tags: ['Admin'],
  summary: 'Offer (or withdraw) a package size',
  request: { params: UpsertPackageRequest.params, body: json(UpsertPackageRequest.body) },
  responses: {
    201: { description: 'Packages', ...json(PackageList) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND'),
  },
});

export function packageRoutes(r: RoleRouters, c: PackageController): void {
  r.admin.get('/classes/:id/packages', validate(ClassPackagesRequest), c.list);
  r.admin.post('/classes/:id/packages', validate(UpsertPackageRequest), c.upsert);
}
