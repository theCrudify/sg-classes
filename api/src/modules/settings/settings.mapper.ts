import type { SettingValueType } from '../../core/codes.generated.js';
import type { SettingRow } from './settings.repository.js';
import type { SettingItemDto } from './settings.dto.js';

export function toSettingDto(r: SettingRow): SettingItemDto {
  return {
    key: r.key,
    value: r.value as number | string | boolean,
    valueType: r.value_type as SettingValueType, // foreign key to setting_value_types
    minValue: r.min_value,
    maxValue: r.max_value,
    description: r.description,
    updatedByName: r.updated_by_name,
    updatedAt: r.updated_at.toISOString(),
  };
}
