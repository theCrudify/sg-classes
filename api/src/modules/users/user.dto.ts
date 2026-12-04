import { z } from 'zod';
import { ROLE } from '../../core/codes.generated.js';
import { listQuery, listSchema } from '../../core/http/listing.js';
import type { RequestDto } from '../../core/middlewares/validate.js';

export const User = z
  .object({
    id: z.uuid(),
    email: z.string(),
    fullName: z.string(),
    role: z.enum(ROLE),
    phone: z.string().nullable(),
    isActive: z.boolean(),
    mustChangePassword: z.boolean(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'User' });
export type UserDto = z.infer<typeof User>;
export const UserList = listSchema(User, 'UserList');
export const CreatedUser = User.extend({
  temporaryPassword: z.string().describe('Shown once; the user must change it at first sign-in'),
}).meta({ id: 'CreatedUser' });

export const USER_SORTS = ['name', 'email', 'role', 'status', 'createdAt'] as const;
export const ListUsersRequest = {
  query: listQuery(USER_SORTS, { sort: 'createdAt', dir: 'desc' })
    .extend({ role: z.enum(ROLE).optional() })
    .strict(),
};
export type ListUsersDto = RequestDto<typeof ListUsersRequest>;
export const CreateUserRequest = {
  body: z
    .object({
      email: z
        .email()
        .max(200)
        .transform((e) => e.toLowerCase()),
      fullName: z.string().trim().min(2).max(120),
      role: z.enum([ROLE.tutor, ROLE.student]),
      phone: z
        .string()
        .regex(/^\+[1-9][0-9]{7,14}$/)
        .nullable()
        .default(null),
    })
    .strict()
    .meta({ id: 'CreateUserBody' }),
};
export type CreateUserDto = RequestDto<typeof CreateUserRequest>;
export const UpdateUserRequest = {
  params: z.object({ id: z.uuid() }).strict(),
  body: z.object({ isActive: z.boolean() }).strict().meta({ id: 'UpdateUserBody' }),
};
export type UpdateUserDto = RequestDto<typeof UpdateUserRequest>;
export const ChangePasswordRequest = {
  body: z
    .object({
      password: z
        .string()
        .min(10)
        .max(72)
        .regex(/[A-Za-z]/)
        .regex(/[0-9]/),
    })
    .strict()
    .meta({ id: 'ChangePasswordBody' }),
};
export type ChangePasswordDto = RequestDto<typeof ChangePasswordRequest>;
