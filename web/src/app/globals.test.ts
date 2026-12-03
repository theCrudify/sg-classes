import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(path.resolve(import.meta.dirname, 'globals.css'), 'utf8');
const token = (name: string) => css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`, 'i'))?.[1] ?? '';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
function contrast(a: string, b: string): number {
  const [l1, l2] = [luminance(token(a)), luminance(token(b))].sort((x, y) => y - x);
  return (l1! + 0.05) / (l2! + 0.05);
}

describe('theme contrast (WCAG AA)', () => {
  it.each([
    ['navy', 'surface'],
    ['navy', 'canvas'],
    ['white', 'navy-deep'],
    ['navy', 'white'],
    ['navy', 'gold'],
    ['navy', 'gold-soft'],
    ['navy', 'cloud'],
    ['white', 'navy'],
    ['white', 'navy-strong'],
    ['white', 'danger-strong'],
    ['muted', 'surface'],
    ['muted', 'white'],
    ['success-strong', 'success-soft'],
    ['danger-strong', 'danger-soft'],
  ])('%s on %s is at least 4.5:1', (fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
});
