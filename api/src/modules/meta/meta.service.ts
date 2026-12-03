import type { IMetaRepository } from './meta.repository.js';
import type { CodesResponseDto } from './meta.dto.js';
import { toCodesDto } from './meta.mapper.js';

export class MetaService {
  constructor(private readonly meta: IMetaRepository) {}

  /** Labels in both languages and behaviour flags; the web app caches this and never hardcodes a status. */
  async codes(): Promise<CodesResponseDto> {
    return toCodesDto(await this.meta.listCodes());
  }
}
