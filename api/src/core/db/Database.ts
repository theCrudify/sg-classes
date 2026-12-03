import pg from 'pg';

export type Queryable = Pick<pg.PoolClient, 'query'>;

/** Wraps the pg Pool. Repositories receive a Queryable so they work inside or outside a transaction. */
export class Database {
  readonly pool: pg.Pool;

  constructor(connectionString: string, max: number) {
    const local = /localhost|127\.0\.0\.1/.test(connectionString);
    this.pool = new pg.Pool({
      connectionString,
      max,
      ssl: local ? undefined : { rejectUnauthorized: false },
    });
  }

  async ping(): Promise<void> {
    await this.pool.query('select 1');
  }

  async transaction<T>(fn: (client: Queryable) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('begin');
      const result = await fn(client);
      await client.query('commit');
      return result;
    } catch (err) {
      await client.query('rollback').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
