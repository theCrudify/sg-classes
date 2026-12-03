import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import { decodeCursor, toPage, type Page } from '../../core/http/pagination.js';
import type { IAuditRepository } from './audit.repository.js';
import type { AuditItemDto, ListAuditDto } from './audit.dto.js';
import { toAuditDto } from './audit.mapper.js';

/** Reads the audit log. Writes happen inside each workflow's transaction via IAuditRepository. */
export class AuditService {
  constructor(private readonly uow: IUnitOfWork<{ audit: IAuditRepository }>) {}

  list(query: ListAuditDto['query']): Promise<Page<AuditItemDto>> {
    return this.uow.read(async ({ audit }) => {
      const rows = await audit.list({ entity: query.entity }, decodeCursor(query.cursor), query.limit + 1);
      return toPage(rows, query.limit, toAuditDto);
    });
  }
}
