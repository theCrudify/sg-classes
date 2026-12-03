import type { RequestHandler } from 'express';
import { NotFoundError } from '../errors/AppError.js';

export interface IFeatureFlags {
  flag(
    key:
      | 'feature_packages'
      | 'feature_refunds'
      | 'feature_notifications'
      | 'feature_payouts'
      | 'feature_costs_forecast',
  ): Promise<boolean>;
}

/**
 * Quality gate (A7.1): an extension's routes answer 404 until its flag is on, so a reviewer
 * never meets a half-built feature.
 */
export function requireFeature(
  flags: IFeatureFlags,
  key: Parameters<IFeatureFlags['flag']>[0],
): RequestHandler {
  return async (_req, _res, next) => {
    if (await flags.flag(key)) return next();
    next(new NotFoundError());
  };
}
