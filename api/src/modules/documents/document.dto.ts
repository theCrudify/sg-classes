import { z } from 'zod';
import type { RequestDto } from '../../core/middlewares/validate.js';

export const DocumentRequest = {
  params: z.object({ kind: z.enum(['invoice', 'receipt', 'credit-note']), id: z.uuid() }).strict(),
};
export type DocumentDto = RequestDto<typeof DocumentRequest>;
