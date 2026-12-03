import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js';

/** A Prisma client or the transaction client handed to Database.transaction callbacks. */
export type Tx = Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'>;

/**
 * Owns the one Prisma client per process. The pg driver adapter keeps queries on unnamed
 * statements, which Supabase's transaction pooler (port 6543) requires.
 */
export class Database {
  readonly client: PrismaClient;

  constructor(connectionString: string, max: number) {
    const local = /localhost|127\.0\.0\.1/.test(connectionString);
    const adapter = new PrismaPg({
      connectionString,
      max,
      ssl: local ? undefined : { rejectUnauthorized: false },
    });
    this.client = new PrismaClient({ adapter });
  }

  async ping(): Promise<void> {
    await this.client.$queryRaw`select 1`;
  }

  /** Runs fn in one short transaction; repositories receive the transaction client. */
  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    return this.client.$transaction((tx) => fn(tx));
  }

  async close(): Promise<void> {
    await this.client.$disconnect();
  }
}
