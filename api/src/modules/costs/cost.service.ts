import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import { NotFoundError } from '../../core/errors/AppError.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import { WibMonth } from '../../domain/WibMonth.js';
import type { IAuditRepository } from '../audit/audit.repository.js';
import type { ICostRepository } from './cost.repository.js';
import type { CostDto, CreateCostDto, ListCostsDto } from './cost.dto.js';
import { toList, type List } from '../../core/http/listing.js';
import { toCostDto } from './cost.mapper.js';

export interface CostRepos {
  costs: ICostRepository;
  audit: IAuditRepository;
}

/** I3 overhead entries: per class, or shared (class null) and allocated by hours taught. */
export class CostService {
  constructor(private readonly uow: IUnitOfWork<CostRepos>) {}

  async list(query: ListCostsDto['query']): Promise<List<CostDto>> {
    const month = query.month ? WibMonth.parse(query.month).dateKey : undefined;
    return toList(await this.uow.read(({ costs }) => costs.search(month, query)), query, toCostDto);
  }

  async create(admin: AuthUser, body: CreateCostDto['body']): Promise<CostDto> {
    const id = await this.uow.run(async ({ costs, audit }) => {
      const id = await costs.insert({
        ...body,
        month: WibMonth.parse(body.month).dateKey,
        createdBy: admin.id,
      });
      await audit.record({
        actorId: admin.id,
        action: 'cost.create',
        entity: 'cost',
        entityId: id,
        after: body,
      });
      return id;
    });
    return toCostDto((await this.uow.read(({ costs }) => costs.find(id)))!);
  }

  async remove(admin: AuthUser, id: string): Promise<void> {
    await this.uow.run(async ({ costs, audit }) => {
      const before = await costs.find(id);
      if (!before || !(await costs.remove(id))) throw new NotFoundError('Cost not found.');
      await audit.record({
        actorId: admin.id,
        action: 'cost.delete',
        entity: 'cost',
        entityId: id,
        before: toCostDto(before),
      });
    });
  }
}
