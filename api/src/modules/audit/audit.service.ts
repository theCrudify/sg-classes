import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import { toList, type List } from '../../core/http/listing.js';
import type { IAuditRepository } from './audit.repository.js';
import type { AuditItemDto, ListAuditDto } from './audit.dto.js';
import { toAuditDto } from './audit.mapper.js';

/** Reads the audit log. Writes happen inside each workflow's transaction via IAuditRepository. */
export class AuditService {
  constructor(private readonly uow: IUnitOfWork<{ audit: IAuditRepository }>) {}

  list(query: ListAuditDto['query']): Promise<List<AuditItemDto>> {
    return this.uow.read(async ({ audit }) => toList(await audit.list(query), query, toAuditDto));
  }
}
