import type { RequestHandler } from 'express';
import { z } from 'zod';
import { ValidationError } from '../errors/AppError.js';

export interface RequestSchemas {
  body?: z.ZodType;
  params?: z.ZodType;
  query?: z.ZodType;
}

export type RequestDto<S extends RequestSchemas> = {
  [K in keyof S]: S[K] extends z.ZodType ? z.infer<S[K]> : never;
};

/** Parses body, params and query with the endpoint's schemas and puts the result on req.dto. */
export function validate(schemas: RequestSchemas): RequestHandler {
  return (req, _res, next) => {
    const dto: Record<string, unknown> = {};
    const fieldErrors: Record<string, string[]> = {};
    for (const part of ['body', 'params', 'query'] as const) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part] ?? {});
      if (result.success) {
        dto[part] = result.data;
      } else {
        for (const issue of result.error.issues) {
          const key = [part, ...issue.path.map(String)].join('.');
          (fieldErrors[key] ??= []).push(issue.message);
        }
      }
    }
    if (Object.keys(fieldErrors).length > 0) {
      next(new ValidationError('Some fields are invalid.', { fieldErrors }));
      return;
    }
    req.dto = dto;
    next();
  };
}
