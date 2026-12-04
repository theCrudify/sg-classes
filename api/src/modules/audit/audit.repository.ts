import type { Tx } from '../../core/db/Database.js';
import { Prisma } from '../../generated/prisma/client.js';
import { likePattern, limitOffset, orderBy } from '../../core/db/listSql.js';
import { type ListQuery } from '../../core/http/listing.js';
import { toJson } from '../../lib/json.js';
import type { AUDIT_SORTS } from './audit.dto.js';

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
  /** Searched by action, entity, actor or reason, sorted and paged in SQL; `entity` filters exactly. */
  list(
    q: ListQuery<(typeof AUDIT_SORTS)[number]> & { entity?: string | undefined },
  ): Promise<(AuditRow & { total_count: number })[]>;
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

  list(q: ListQuery<(typeof AUDIT_SORTS)[number]> & { entity?: string | undefined }) {
    const like = likePattern(q.q);
    const sorts = {
      createdAt: Prisma.sql`a.created_at`,
      actor: Prisma.sql`lower(p.full_name)`,
      action: Prisma.sql`a.action`,
      entity: Prisma.sql`a.entity`,
    };
    return this.db.$queryRaw<(AuditRow & { total_count: number })[]>`
      select a.id, a.actor_id, p.full_name as actor_name, a.action, a.entity, a.entity_id, a.before, a.after,
             a.reason, a.created_at, count(*) over()::int as total_count
      from app.audit_log a
      left join app.profiles p on p.id = a.actor_id
      where (${q.entity ?? null}::text is null or a.entity = ${q.entity ?? null})
        and (${like}::text is null or a.action ilike ${like} or a.entity ilike ${like}
             or p.full_name ilike ${like} or a.reason ilike ${like})
      ${orderBy(sorts, q, Prisma.sql`a.id`)}
      ${limitOffset(q)}`;
  }
}
