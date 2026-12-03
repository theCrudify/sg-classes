import { describe, expect, it } from 'vitest';
import type { PackageRow } from './package.repository.js';
import { PackageService } from './package.service.js';

const offered: PackageRow[] = [
  { id: 'p12', class_id: 'c', hours: 12, is_active: true },
  { id: 'p24', class_id: 'c', hours: 24, is_active: true },
  { id: 'p6', class_id: 'c', hours: 6, is_active: false },
];

describe('PackageService.resolve', () => {
  it('uses the chosen active package, or the class default', () => {
    expect(PackageService.resolve(offered, 'p24', 12)).toBe(24);
    expect(PackageService.resolve(offered, undefined, 12)).toBe(12);
  });

  it('scenario 35: a package the class does not offer is PACKAGE_NOT_OFFERED', () => {
    expect(() => PackageService.resolve(offered, 'p6', 12)).toThrow(
      expect.objectContaining({ code: 'PACKAGE_NOT_OFFERED' }),
    );
    expect(() => PackageService.resolve(offered, 'other', 12)).toThrow(
      expect.objectContaining({ code: 'PACKAGE_NOT_OFFERED' }),
    );
  });
});
