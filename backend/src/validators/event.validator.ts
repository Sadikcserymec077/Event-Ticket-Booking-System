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

/**
 * Treats omitted or blank query string values as `undefined` so optional search
 * filters passed as empty strings do not trigger false numeric/date failures.
 */
function emptyToUndefined(value: unknown): unknown {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }
  return value;
}

const optionalTrimmedString = z.preprocess(
  emptyToUndefined,
  z.string().trim().min(1).optional()
);

const optionalQueryDate = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .trim()
    .refine((value) => !Number.isNaN(Date.parse(value)), {
      message: 'Invalid date format',
    })
    .transform((value) => new Date(value))
    .optional()
);

const optionalNonNegativeNumber = z.preprocess(
  emptyToUndefined,
  z
    .union([z.number(), z.string().trim()])
    .transform((value, ctx) => {
      const parsed = typeof value === 'number' ? value : Number(value);
      if (!Number.isFinite(parsed)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Price must be a valid finite number',
        });
        return z.NEVER;
      }
      if (parsed < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Price cannot be negative',
        });
        return z.NEVER;
      }
      return parsed;
    })
    .optional()
);

/**
 * Validates optional `GET /api/events/search` query parameters and enforces
 * consistent numeric/date bounds (`minPrice <= maxPrice`, `startDate <= endDate`).
 */
export const searchEventsQuerySchema = z
  .object({
    name: optionalTrimmedString,
    venue: optionalTrimmedString,
    category: optionalTrimmedString,
    startDate: optionalQueryDate,
    endDate: optionalQueryDate,
    minPrice: optionalNonNegativeNumber,
    maxPrice: optionalNonNegativeNumber,
  })
  .superRefine((query, ctx) => {
    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'minPrice cannot exceed maxPrice',
      });
    }

    if (
      query.startDate !== undefined &&
      query.endDate !== undefined &&
      query.startDate > query.endDate
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startDate'],
        message: 'startDate cannot be later than endDate',
      });
    }
  });

/**
 * Validates admin seat-restocking payloads. Requires `seats` to be a strict
 * JavaScript whole integer >= 1 (no string coercion, zero, negatives, or floats).
 */
export const addSeatsSchema = z.object({
  seats: z
    .number({
      required_error: 'Number of seats is required',
      invalid_type_error: 'Seats must be a number',
    })
    .int('Seats must be a whole integer')
    .min(1, 'Must add at least 1 seat'),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
