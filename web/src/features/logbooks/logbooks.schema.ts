import { z } from 'zod';

const text = z.string().trim().min(1, 'required').max(4000, 'invalid');

export const EntrySchema = z.object({
  lessonId: z.uuid('invalid'),
  topic: text,
  activities: text,
  observation: text,
  recommendation: text,
});

export const SubmitSchema = z.object({ id: z.uuid('invalid') });
export const RequestChangesSchema = z.object({
  id: z.uuid('invalid'),
  note: z.string().trim().min(3, 'tooShort').max(2000, 'invalid'),
});
