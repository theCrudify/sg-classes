import type { IMetaRepository } from './meta.repository.js';
import type { CodesResponseDto, FeaturesDto } from './meta.dto.js';
import type { IFeatureFlags } from '../../core/middlewares/requireFeature.js';
import { toCodesDto } from './meta.mapper.js';

export class MetaService {
  constructor(
    private readonly meta: IMetaRepository,
    private readonly flags?: IFeatureFlags,
  ) {}

  async features(): Promise<FeaturesDto> {
    const f = (k: Parameters<IFeatureFlags['flag']>[0]) => this.flags?.flag(k) ?? Promise.resolve(false);
    const [packages, refunds, notifications, payouts, costsForecast] = await Promise.all([
      f('feature_packages'),
      f('feature_refunds'),
      f('feature_notifications'),
      f('feature_payouts'),
      f('feature_costs_forecast'),
    ]);
    return { packages, refunds, notifications, payouts, costsForecast };
  }

  /** Labels in both languages and behaviour flags; the web app caches this and never hardcodes a status. */
  async codes(): Promise<CodesResponseDto> {
    return toCodesDto(await this.meta.listCodes());
  }
}
