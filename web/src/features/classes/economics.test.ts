import { describe, expect, it } from 'vitest';
import { profitableFrom } from './economics';

describe('profitableFrom', () => {
  it('is the first student count whose payments exceed the tutor pay', () => {
    expect(profitableFrom(150000, 150000)).toBe(2); // one student only breaks even
    expect(profitableFrom(150000, 100000)).toBe(1);
    expect(profitableFrom(40000, 100000)).toBe(3); // 2 × 40k = 80k < 100k; 3 × 40k = 120k
    expect(profitableFrom(50000, 100000)).toBe(3); // 2 × 50k only breaks even
  });
});
