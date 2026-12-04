import { validate } from '../../core/middlewares/validate.js';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { RoleRouters } from '../../core/http/RoleRouters.js';
import type { SettingsController } from './settings.controller.js';
import { ListSettingsRequest, SettingItem, SettingsResponse, UpdateSettingRequest } from './settings.dto.js';

registry.registerPath({
  method: 'get',
  path: '/admin/settings',
  tags: ['Admin'],
  summary: 'Every tunable value with its allowed range and who changed it last',
  request: { query: ListSettingsRequest.query },
  responses: {
    200: { description: 'Settings', content: { 'application/json': { schema: SettingsResponse } } },
    ...errorResponses('FORBIDDEN', 'VALIDATION_FAILED'),
  },
});
registry.registerPath({
  method: 'patch',
  path: '/admin/settings',
  tags: ['Admin'],
  summary: 'Change one setting within its range (audit-logged, live within 60 seconds)',
  request: { body: { content: { 'application/json': { schema: UpdateSettingRequest.body } } } },
  responses: {
    200: { description: 'Updated', content: { 'application/json': { schema: SettingItem } } },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND'),
  },
});

export function settingsRoutes(r: RoleRouters, c: SettingsController): void {
  r.admin.get('/settings', validate(ListSettingsRequest), c.list);
  r.admin.patch('/settings', validate(UpdateSettingRequest), c.update);
}
