import type { RequestHandler } from 'express';
import { validate } from '../../core/middlewares/validate.js';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { RoleRouters } from '../../core/http/RoleRouters.js';
import type { CostController } from './cost.controller.js';
import { Cost, CostIdRequest, CostList, CreateCostRequest, ListCostsRequest } from './cost.dto.js';

const json = <T>(schema: T) => ({ content: { 'application/json': { schema } } });

registry.registerPath({
  method: 'get',
  path: '/admin/costs',
  tags: ['Admin'],
  summary: 'Overhead entries',
  request: { query: ListCostsRequest.query },
  responses: { 200: { description: 'Costs', ...json(CostList) }, ...errorResponses('FORBIDDEN') },
});
registry.registerPath({
  method: 'post',
  path: '/admin/costs',
  tags: ['Admin'],
  summary: 'Record a monthly cost (class or shared)',
  request: { body: json(CreateCostRequest.body) },
  responses: { 201: { description: 'Cost', ...json(Cost) }, ...errorResponses('FORBIDDEN') },
});
registry.registerPath({
  method: 'delete',
  path: '/admin/costs/{id}',
  tags: ['Admin'],
  summary: 'Remove a cost entry',
  request: { params: CostIdRequest.params },
  responses: { 204: { description: 'Removed' }, ...errorResponses('FORBIDDEN', 'NOT_FOUND') },
});

export function costRoutes(r: RoleRouters, c: CostController, gate: RequestHandler): void {
  r.admin.get('/costs', gate, validate(ListCostsRequest), c.list);
  r.admin.post('/costs', gate, validate(CreateCostRequest), c.create);
  r.admin.delete('/costs/:id', gate, validate(CostIdRequest), c.remove);
}
