import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@/lib/api/errors';
import en from './en.json';
import id from './id.json';

type Tree = { [k: string]: string | Tree };

function keys(tree: Tree, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([k, v]) =>
    typeof v === 'string' ? [`${prefix}${k}`] : keys(v, `${prefix}${k}.`),
  );
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) ? [p] : [];
  });
}

describe('messages (scenario 28)', () => {
  it('en.json and id.json have identical keys', () => {
    expect(keys(id as Tree).sort()).toEqual(keys(en as Tree).sort());
  });

  it('every A8 error code has a message in both languages', () => {
    for (const code of ERROR_CODES) {
      expect((en as Tree & { errors: Tree }).errors[code], code).toBeTypeOf('string');
      expect((id as Tree & { errors: Tree }).errors[code], code).toBeTypeOf('string');
    }
  });

  it('every static key used in the code exists', () => {
    const all = new Set(keys(en as Tree));
    const missing: string[] = [];
    for (const file of walk(path.resolve(import.meta.dirname, '..'))) {
      const src = readFileSync(file, 'utf8');
      const vars = new Map<string, string>();
      for (const m of src.matchAll(
        /const (\w+) = (?:await )?(?:use|get)Translations\(\s*(?:\{[^}]*namespace:\s*)?'([\w.]+)'/g,
      )) {
        vars.set(m[1]!, m[2]!);
      }
      for (const [v, ns] of vars) {
        for (const m of src.matchAll(new RegExp(`\\b${v}(?:\\.rich)?\\(\\s*'([\\w.]+)'`, 'g'))) {
          if (!all.has(`${ns}.${m[1]}`)) missing.push(`${path.basename(file)}: ${ns}.${m[1]}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });
});
