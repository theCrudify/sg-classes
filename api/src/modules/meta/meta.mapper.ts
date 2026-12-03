import type { BadgeTone } from '../../core/codes.generated.js';
import type { CodeRow } from './meta.repository.js';
import type { CodesResponseDto } from './meta.dto.js';

export function toCodesDto(rows: CodeRow[]): CodesResponseDto {
  const groups: CodesResponseDto['groups'] = {};
  for (const row of rows) {
    (groups[row.type] ??= []).push({
      code: row.code,
      labelEn: row.label_en,
      labelId: row.label_id,
      sortOrder: row.sort_order,
      tone: row.tone as BadgeTone, // foreign key to badge_tones
      flags: row.flags,
    });
  }
  return { groups };
}
