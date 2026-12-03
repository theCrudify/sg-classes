import { OpenAPIRegistry, OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import { ERROR_STATUS, type ErrorCode } from '../errors/errorCodes.js';

/** Every routes file registers its paths here; the document is served and exported from it. */
export const registry = new OpenAPIRegistry();

export const bearerAuth = registry.registerComponent('securitySchemes', 'bearerAuth', {
  type: 'http',
  scheme: 'bearer',
  bearerFormat: 'JWT',
  description: 'Supabase access token',
});

export const ErrorResponse = z
  .object({
    error: z.object({
      code: z.enum(Object.keys(ERROR_STATUS) as [ErrorCode, ...ErrorCode[]]),
      message: z.string(),
      details: z.record(z.string(), z.unknown()),
    }),
  })
  .meta({ id: 'ErrorResponse' });

/** Documents the error responses an endpoint can return, grouped by HTTP status. */
export function errorResponses(...codes: ErrorCode[]) {
  const all: ErrorCode[] = ['VALIDATION_FAILED', 'UNAUTHENTICATED', ...codes];
  const byStatus = new Map<number, ErrorCode[]>();
  for (const code of all)
    byStatus.set(ERROR_STATUS[code], [...(byStatus.get(ERROR_STATUS[code]) ?? []), code]);
  return Object.fromEntries(
    [...byStatus].map(([status, list]) => [
      status,
      { description: list.join(', '), content: { 'application/json': { schema: ErrorResponse } } },
    ]),
  );
}

export function generateOpenApi() {
  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: '3.1.0',
    info: {
      title: 'Star Generation Classes API',
      version: '1.0.0',
      description: 'Group class enrollment and billing. Times are ISO-8601 UTC; money is integer rupiah.',
    },
    servers: [{ url: '/api/v1' }],
    security: [{ [bearerAuth.name]: [] }],
  });
}
