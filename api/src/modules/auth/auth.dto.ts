import { z } from 'zod';
import { LOCALE, ROLE } from '../../core/codes.generated.js';
import type { RequestDto } from '../../core/middlewares/validate.js';

export const MeResponse = z
  .object({
    id: z.uuid(),
    email: z.string(),
    fullName: z.string(),
    role: z.enum(ROLE),
    preferredLocale: z.enum(LOCALE).nullable(),
    mustChangePassword: z.boolean(),
  })
  .meta({ id: 'Me' });
export type MeResponseDto = z.infer<typeof MeResponse>;

export const UpdateMeRequest = {
  body: z
    .object({ preferredLocale: z.enum(LOCALE) })
    .strict()
    .meta({ id: 'UpdateMeBody' }),
};
export type UpdateMeDto = RequestDto<typeof UpdateMeRequest>;
