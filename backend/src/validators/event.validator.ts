import { z } from 'zod';

/**
 * Normalizes event codes at the validation boundary (`trim().toUpperCase()`) so
 * case or whitespace variants (e.g. "evt-001" vs "EVT-001") map consistently.
 */
const eventCodeSchema = z
  .string({ required_error: 'Event code is required' })
  .trim()
  .min(1, 'Event code is required')
  .max(50, 'Event code must be at most 50 characters')
  .transform((value) => value.toUpperCase());

const dateTimeSchema = z
  .string({ required_error: 'Event dateTime is required' })
  .trim()
  .min(1, 'Event dateTime is required')
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: 'Invalid dateTime format',
  })
  .transform((value) => new Date(value));

export const createEventSchema = z.object({
  eventCode: eventCodeSchema,
  name: z
    .string({ required_error: 'Event name is required' })
    .trim()
    .min(1, 'Event name is required')
    .max(150, 'Event name must be at most 150 characters'),
  venue: z
    .string({ required_error: 'Venue is required' })
    .trim()
    .min(1, 'Venue is required')
    .max(150, 'Venue must be at most 150 characters'),
  category: z
    .string({ required_error: 'Category is required' })
    .trim()
    .min(1, 'Category is required')
    .max(80, 'Category must be at most 80 characters'),
  dateTime: dateTimeSchema,
  ticketPrice: z
    .number({
      required_error: 'Ticket price is required',
      invalid_type_error: 'Ticket price must be a number',
    })
    .finite('Ticket price must be finite')
    .min(0, 'Ticket price cannot be negative'),
  seatsAvailable: z
    .number({
      required_error: 'Seats available is required',
      invalid_type_error: 'Seats available must be a number',
    })
    .int('Seats available must be a whole integer')
    .min(0, 'Seats available cannot be negative'),
});

export const updateEventSchema = createEventSchema.partial();

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
