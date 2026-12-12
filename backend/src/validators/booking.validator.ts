import { z } from 'zod';

/**
 * Validates ticket booking payloads. Requires `tickets` to be a strict
 * JavaScript whole integer >= 1 (no string coercion or fractional values).
 */
export const bookTicketsSchema = z.object({
  tickets: z
    .number({
      required_error: 'Number of tickets is required',
      invalid_type_error: 'Tickets must be a number',
    })
    .int('Tickets must be a whole integer')
    .min(1, 'Must book at least 1 ticket'),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
