import type { IMetaRepository } from './meta.repository.js';
import type { CodesResponseDto, FeaturesDto } from './meta.dto.js';
import type { IFeatureFlags } from '../../core/middlewares/requireFeature.js';
import type { SettingsService } from '../settings/settings.service.js';
import { toCodesDto } from './meta.mapper.js';

export class MetaService {
  constructor(
    private readonly meta: IMetaRepository,
    private readonly flags?: IFeatureFlags & Pick<SettingsService, 'int'>,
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
    // Lesson length rules, so the scheduling form offers only what the database accepts.
    const int = (k: 'lesson_min_minutes' | 'lesson_max_minutes' | 'lesson_step_minutes') => {
      if (!this.flags) throw new Error('Settings are not available');
      return this.flags.int(k);
    };
    const [minMinutes, maxMinutes, stepMinutes] = await Promise.all([
      int('lesson_min_minutes'),
      int('lesson_max_minutes'),
      int('lesson_step_minutes'),
    ]);
    return {
      packages,
      refunds,
      notifications,
      payouts,
      costsForecast,
      lessonRules: { minMinutes, maxMinutes, stepMinutes },
    };
  }

  /** Labels in both languages and behaviour flags; the web app caches this and never hardcodes a status. */
  async codes(): Promise<CodesResponseDto> {
    return toCodesDto(await this.meta.listCodes());
  }
}
