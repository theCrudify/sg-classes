import { Router } from 'express';
import { validate } from '../../core/middlewares/validate.js';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { RoleRouters } from '../../core/http/RoleRouters.js';
import type { UserController } from './user.controller.js';
import {
  ChangePasswordRequest,
  CreatedUser,
  CreateUserRequest,
  ListUsersRequest,
  UpdateUserRequest,
  User,
  UserList,
} from './user.dto.js';

const json = <T>(schema: T) => ({ content: { 'application/json': { schema } } });

registry.registerPath({
  method: 'get',
  path: '/admin/users',
  tags: ['Admin'],
  summary: 'Accounts',
  request: { query: ListUsersRequest.query },
  responses: {
    200: { description: 'Page', ...json(UserList) },
    ...errorResponses('FORBIDDEN', 'VALIDATION_FAILED'),
  },
});
registry.registerPath({
  method: 'post',
  path: '/admin/users',
  tags: ['Admin'],
  summary: 'Create a tutor or student account with a one-time password',
  request: { body: json(CreateUserRequest.body) },
  responses: { 201: { description: 'Created', ...json(CreatedUser) }, ...errorResponses('FORBIDDEN') },
});
registry.registerPath({
  method: 'patch',
  path: '/admin/users/{id}',
  tags: ['Admin'],
  summary: 'Deactivate or reactivate an account',
  request: { params: UpdateUserRequest.params, body: json(UpdateUserRequest.body) },
  responses: { 200: { description: 'Account', ...json(User) }, ...errorResponses('FORBIDDEN', 'NOT_FOUND') },
});
registry.registerPath({
  method: 'post',
  path: '/me/password',
  tags: ['Me'],
  summary: 'Change password (required at first sign-in)',
  request: { body: json(ChangePasswordRequest.body) },
  responses: { 200: { description: 'Changed' }, ...errorResponses() },
});

export function userRoutes(r: RoleRouters, c: UserController): Router {
  r.admin.get('/users', validate(ListUsersRequest), c.list);
  r.admin.post('/users', validate(CreateUserRequest), c.create);
  r.admin.patch('/users/:id', validate(UpdateUserRequest), c.update);
  const shared = Router();
  shared.post('/me/password', validate(ChangePasswordRequest), c.changePassword);
  return shared;
}
