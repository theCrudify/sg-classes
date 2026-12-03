import type { Tx } from '../../core/db/Database.js';
import { afterCursor, type Cursor, NEWEST_FIRST } from '../../core/http/pagination.js';
import { toJson } from '../../lib/json.js';

export interface AuditEntry {
  actorId: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  reason?: string | null;
}

export interface AuditRow {
  id: string;
  actor_id: string | null;
  actor_name: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  before: unknown;
  after: unknown;
  reason: string | null;
  created_at: Date;
}

export interface IAuditRepository {
  record(entry: AuditEntry): Promise<void>;
  list(filter: { entity?: string }, cursor: Cursor | undefined, take: number): Promise<AuditRow[]>;
}

export class AuditRepository implements IAuditRepository {
  constructor(private readonly db: Tx) {}

  async record(e: AuditEntry): Promise<void> {
    await this.db.audit_log.create({
      data: {
        actor_id: e.actorId,
        action: e.action,
        entity: e.entity,
        entity_id: e.entityId ?? null,
        before: e.before === undefined ? undefined : (toJson(e.before) as object),
        after: e.after === undefined ? undefined : (toJson(e.after) as object),
        reason: e.reason ?? null,
      },
    });
  }

  async list(filter: { entity?: string }, cursor: Cursor | undefined, take: number): Promise<AuditRow[]> {
    const rows = await this.db.audit_log.findMany({
      where: { ...(filter.entity ? { entity: filter.entity } : {}), ...afterCursor(cursor) },
      orderBy: NEWEST_FIRST,
      take,
      select: {
        id: true,
        actor_id: true,
        action: true,
        entity: true,
        entity_id: true,
        before: true,
        after: true,
        reason: true,
        created_at: true,
        profiles: { select: { full_name: true } },
      },
    });
    return rows.map(({ profiles, ...r }) => ({ ...r, actor_name: profiles?.full_name ?? null }));
  }
}
