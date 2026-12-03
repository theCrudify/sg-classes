import { z } from 'zod';

export const LoginSchema = z.object({
  email: z.email('invalidEmail'),
  password: z.string().min(1, 'required'),
});
