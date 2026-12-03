import { z } from 'zod';
import { SETTING_VALUE_TYPE } from '../../core/codes.generated.js';
import type { RequestDto } from '../../core/middlewares/validate.js';

export const SettingItem = z
  .object({
    key: z.string(),
    value: z.union([z.number(), z.string(), z.boolean()]),
    valueType: z.enum(SETTING_VALUE_TYPE),
    minValue: z.number().nullable(),
    maxValue: z.number().nullable(),
    description: z.string(),
    updatedByName: z.string().nullable(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'Setting' });
export const SettingsResponse = z.object({ items: z.array(SettingItem) }).meta({ id: 'Settings' });
export type SettingItemDto = z.infer<typeof SettingItem>;

export const UpdateSettingRequest = {
  body: z
    .object({
      key: z.string().min(1).max(64),
      value: z.union([z.number(), z.string().max(20), z.boolean()]),
    })
    .strict()
    .meta({ id: 'UpdateSettingBody' }),
};
export type UpdateSettingDto = RequestDto<typeof UpdateSettingRequest>;
