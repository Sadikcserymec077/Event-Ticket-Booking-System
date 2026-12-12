import { z } from 'zod';
import { AppError } from './AppError';

const uuidSchema = z.string().uuid();

/**
 * Validates that a route parameter is a well-formed UUID before querying
 * PostgreSQL `@db.Uuid` columns, throwing a clean HTTP 400 AppError otherwise.
 */
export function assertValidUuid(id: string, resourceName = 'resource'): void {
  if (!uuidSchema.safeParse(id).success) {
    const normalizedName = resourceName.trim().toLowerCase() || 'resource';
    const codeSuffix = normalizedName.toUpperCase().replace(/[^A-Z0-9]+/g, '_');

    throw new AppError(`Invalid ${normalizedName} ID format`, 400, {
      code: `INVALID_${codeSuffix}_ID`,
    });
  }
}
