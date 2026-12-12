import type { Prisma } from '@prisma/client';

export type DecimalLike = Prisma.Decimal | number | string;

/**
 * Converts a Prisma `Decimal(10, 2)` or numeric value to a JavaScript `number`
 * for consistent JSON serialization across API responses.
 */
export function decimalToNumber(value: DecimalLike): number {
  return Number(value);
}

/**
 * Computes a booking total (`ticketPrice * tickets`) rounded cleanly to
 * 2 decimal places to avoid IEEE-754 floating-point drift.
 */
export function calculateBookingTotal(
  ticketPrice: DecimalLike,
  tickets: number
): number {
  return Math.round(decimalToNumber(ticketPrice) * tickets * 100) / 100;
}
