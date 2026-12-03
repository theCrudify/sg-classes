import { WibMonth } from '../../domain/WibMonth.js';
import type { CostRow } from './cost.repository.js';
import type { CostDto } from './cost.dto.js';

export function toCostDto(r: CostRow): CostDto {
  return {
    id: r.id,
    classId: r.class_id,
    className: r.class_name,
    month: WibMonth.fromDateKey(r.month).key,
    category: r.category,
    amount: Number(r.amount),
    note: r.note,
  };
}
