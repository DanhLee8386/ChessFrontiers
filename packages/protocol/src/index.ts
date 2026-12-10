import { z } from 'zod';

export const LoadoutSchema = z.object({
  K: z.string(),
  Q: z.string(),
  R: z.string(),
  B: z.string(),
  N: z.string(),
  P: z.string(),
});

export type LoadoutDto = z.infer<typeof LoadoutSchema>;
