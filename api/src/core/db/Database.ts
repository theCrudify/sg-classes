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

  /** onQuery is for tests that count queries per request (B11: no N+1). */
  constructor(connectionString: string, max: number, onQuery?: () => void) {
    const local = /localhost|127\.0\.0\.1/.test(connectionString);
    const adapter = new PrismaPg({
      // pg lets a URL's sslmode override the ssl object below (sslmode=require now means
      // verify-full, which Supabase's pooler certificate fails), so the object decides.
      connectionString: local ? connectionString : withoutSslMode(connectionString),
      max,
      ssl: local ? undefined : { rejectUnauthorized: false },
    });
    this.client = new PrismaClient({ adapter, log: onQuery ? [{ emit: 'event', level: 'query' }] : [] });
    if (onQuery) (this.client as unknown as { $on(e: 'query', cb: () => void): void }).$on('query', onQuery);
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

function withoutSslMode(url: string): string {
  const u = new URL(url);
  u.searchParams.delete('sslmode');
  return u.toString();
}
