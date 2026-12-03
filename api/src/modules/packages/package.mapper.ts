import { Money } from '../../domain/Money.js';
import type { PackageRow } from './package.repository.js';
import type { PackageDto } from './package.dto.js';

/** A package with its price at today's student rate. */
export function toPackageDto(r: PackageRow, studentRate: bigint | number): PackageDto {
  return {
    id: r.id,
    hours: r.hours,
    isActive: r.is_active,
    price: Money.of(studentRate).times(r.hours).rupiah,
  };
}
