import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const createBookingSchema = z.object({
  environmentId: z.string().regex(objectIdRegex, 'Valid environmentId is required'),
  startTime: z.string().datetime({ message: 'startTime must be a valid ISO-8601 UTC string' }),
  endTime: z.string().datetime({ message: 'endTime must be a valid ISO-8601 UTC string' }),
  purpose: z.string().trim().min(3, 'Purpose must be at least 3 characters').max(200),
  branch: z.string().trim().min(1, 'Branch is required').max(120)
});

export const listBookingsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  environmentId: z.string().regex(objectIdRegex).optional(),
  userId: z.string().regex(objectIdRegex).optional(),
  status: z.enum(['active', 'released', 'cancelled']).optional()
});
