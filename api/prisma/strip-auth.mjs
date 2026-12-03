#!/usr/bin/env node
// Prisma can only introspect app.* with auth listed too (app.profiles.id references auth.users),
// so `db pull` brings in Supabase's own auth tables and enums. The API never queries them;
// this keeps schema.prisma to our app schema: no auth models, no enums, no relation to auth.users.
// The foreign key itself stays in the database (supabase/migrations).
import { readFileSync, writeFileSync } from 'node:fs';

const file = new URL('./schema.prisma', import.meta.url);
const src = readFileSync(file, 'utf8');
const authNames = new Set();
// A block is its leading /// comments plus `model|enum|view|type Name { ... }` up to the closing brace.
const kept = src.replace(
  /(?:^\/\/\/[^\n]*\n)*^(model|enum|view|type) (\w+) \{[\s\S]*?^\}\n?/gm,
  (block, kind, name) => {
    if (kind !== 'enum' && !block.includes('@@schema("auth")')) return block;
    authNames.add(name);
    return '';
  },
);
// Drop fields in app models whose type is an auth model (the profiles -> users relation).
const fieldType = /^\s+\w+\s+(\w+)(\[\]|\?)?(\s|$)/;
const out = kept
  .split('\n')
  .filter((line) => {
    const m = line.match(fieldType);
    return !(m && authNames.has(m[1]));
  })
  .join('\n');
writeFileSync(file, `${out.replace(/\n{3,}/g, '\n\n').trimEnd()}\n`);
const left = (out.match(/^enum /gm) ?? []).length + (out.match(/@@schema\("auth"\)/g) ?? []).length;
if (left) throw new Error(`strip-auth: ${left} auth/enum blocks left`);
console.log(`strip-auth: removed ${authNames.size} auth models/enums`);
