import { z } from 'zod';

const rupiah = z.coerce.number({ error: 'positive' }).int('invalid').positive('positive');

/** Form input checked before the API call; the API validates again and stays the authority (C9). */
export const ClassFormSchema = z.object({
  name: z.string().trim().min(1, 'required').max(120, 'invalid'),
  description: z.string().trim().max(2000, 'invalid').default(''),
  tutorId: z.uuid('required'),
  capacity: z.coerce.number().int('invalid').min(1, 'positive').max(100, 'invalid'),
  packageHours: z.coerce.number().int('invalid').min(1, 'positive').max(200, 'invalid'),
  studentRate: rupiah,
  tutorRate: rupiah,
  confirmUnprofitable: z
    .string()
    .optional()
    .transform((v) => v === 'on'),
});
export type ClassFormInput = z.infer<typeof ClassFormSchema>;

export function formToObject(form: FormData) {
  return Object.fromEntries(form.entries());
}
