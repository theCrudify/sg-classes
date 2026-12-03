import 'dotenv/config';
import { afterAll, describe, expect, it } from 'vitest';
import { Database } from './Database.js';

// Runs only where a database is configured (CI and local dev), not in pure unit runs.
const url = process.env.DATABASE_URL;
const db = url ? new Database(url, 1) : undefined;

describe.skipIf(!db)('Database (Prisma over pg)', () => {
  afterAll(() => db?.close());

  it('reads the seeded class through the generated client', async () => {
    const cls = await db!.client.classes.findFirst({ select: { capacity: true, class_rates: true } });
    expect(cls?.capacity).toBe(2);
  });

  it('rolls back a failed transaction', async () => {
    await expect(
      db!.transaction(async (tx) => {
        await tx.audit_log.create({ data: { action: 'test', entity: 'test' } });
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(await db!.client.audit_log.count({ where: { entity: 'test' } })).toBe(0);
  });
});
