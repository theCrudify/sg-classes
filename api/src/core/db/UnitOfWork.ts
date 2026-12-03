import type { Database, Tx } from './Database.js';

/**
 * A set of repositories bound to one client. `run` binds them to a fresh transaction, so every
 * write in a workflow commits or rolls back together; `read` binds them to the pool.
 * Services depend on IUnitOfWork, so unit tests pass fakes and need no database.
 */
export interface IUnitOfWork<R> {
  run<T>(fn: (repos: R) => Promise<T>): Promise<T>;
  read<T>(fn: (repos: R) => Promise<T>): Promise<T>;
}

export class UnitOfWork<R> implements IUnitOfWork<R> {
  constructor(
    private readonly db: Database,
    private readonly bind: (client: Tx) => R,
  ) {}

  run<T>(fn: (repos: R) => Promise<T>): Promise<T> {
    return this.db.transaction((tx) => fn(this.bind(tx)));
  }

  read<T>(fn: (repos: R) => Promise<T>): Promise<T> {
    return fn(this.bind(this.db.client));
  }
}

/** Test double: runs the callback against in-memory repositories. */
export class FakeUnitOfWork<R> implements IUnitOfWork<R> {
  constructor(readonly repos: R) {}
  run<T>(fn: (repos: R) => Promise<T>): Promise<T> {
    return fn(this.repos);
  }
  read<T>(fn: (repos: R) => Promise<T>): Promise<T> {
    return fn(this.repos);
  }
}
