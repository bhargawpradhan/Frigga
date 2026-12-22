import { z } from 'zod';

const optionalUrlSchema = z
  .string()
  .trim()
  .max(250)
  .refine((val) => val === '' || /^https?:\/\/.+/.test(val), {
    message: 'URL must start with http:// or https://'
  })
  .optional();

export const createEnvironmentSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  type: z.enum(['staging', 'qa', 'demo']),
  url: optionalUrlSchema.default(''),
  description: z.string().trim().max(300).optional().default('')
});

export const updateEnvironmentSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    type: z.enum(['staging', 'qa', 'demo']).optional(),
    url: optionalUrlSchema,
    description: z.string().trim().max(300).optional(),
    isActive: z.boolean().optional()
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update'
  });

export const listEnvironmentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  active: z.enum(['true', 'false', 'all']).optional().default('true'),
  type: z.enum(['staging', 'qa', 'demo']).optional(),
  q: z.string().trim().max(80).optional()
});
