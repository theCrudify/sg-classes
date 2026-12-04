import { z } from 'zod';
import { SETTING_VALUE_TYPE } from '../../core/codes.generated.js';
import type { RequestDto } from '../../core/middlewares/validate.js';
import { listQuery, listSchema } from '../../core/http/listing.js';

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
export const SettingsResponse = listSchema(SettingItem, 'Settings');
export const SETTING_SORTS = ['key', 'description', 'range', 'updatedAt'] as const;
export const ListSettingsRequest = {
  query: listQuery(SETTING_SORTS, { sort: 'key', dir: 'asc' }).strict(),
};
export type ListSettingsDto = RequestDto<typeof ListSettingsRequest>;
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
